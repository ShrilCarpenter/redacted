"""Deploy Redacted FastAPI backend to AWS Lambda with Function URL in ap-southeast-2."""

import io
import json
import os
import shutil
import subprocess
import sys
import time
import zipfile
from pathlib import Path

import boto3
from botocore.config import Config

PROJECT_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = PROJECT_ROOT / "backend"
BUILD_DIR = PROJECT_ROOT / "build"
ZIP_PATH = BUILD_DIR / "lambda_backend.zip"

AWS_REGION = "ap-southeast-2"
AWS_PROFILE = "redacted"
ROLE_NAME = "RedactedBackendLambdaRole"
FUNCTION_NAME = "redacted-api-backend"

HARNESS_ARN = "arn:aws:bedrock-agentcore:ap-southeast-2:757912432767:harness/redacted_document_assistant-uGYRIUY19R"
HARNESS_ID = "redacted_document_assistant-uGYRIUY19R"
GUARDRAIL_ID = "0g6g8mte917z"
S3_BUCKET = "redacted-docs-757912432767-ap-southeast-2"
AUDIT_DYNAMODB_TABLE = "redacted-audit-events-wa-review"

def get_session():
    return boto3.Session(profile_name=AWS_PROFILE, region_name=AWS_REGION)

def ensure_iam_role(iam_client):
    trust_policy = {
        "Version": "2012-10-17",
        "Statement": [
            {
                "Effect": "Allow",
                "Principal": {"Service": "lambda.amazonaws.com"},
                "Action": "sts:AssumeRole"
            }
        ]
    }

    try:
        resp = iam_client.get_role(RoleName=ROLE_NAME)
        role_arn = resp["Role"]["Arn"]
        print(f"Existing IAM Role found: {role_arn}")
    except iam_client.exceptions.NoSuchEntityException:
        print(f"Creating IAM Role: {ROLE_NAME}...")
        resp = iam_client.create_role(
            RoleName=ROLE_NAME,
            AssumeRolePolicyDocument=json.dumps(trust_policy),
            Description="Execution role for Redacted FastAPI Lambda Backend"
        )
        role_arn = resp["Role"]["Arn"]
        print(f"Created IAM Role: {role_arn}")
        time.sleep(8)  # Wait for IAM propagation

    # Attach managed policy for basic CloudWatch logs
    iam_client.attach_role_policy(
        RoleName=ROLE_NAME,
        PolicyArn="arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
    )

    # Scoped inline policy for AgentCore, S3, Mantle, and Guardrails
    inline_policy = {
        "Version": "2012-10-17",
        "Statement": [
            {
                "Sid": "AgentCoreAccess",
                "Effect": "Allow",
                "Action": [
                    "bedrock-agentcore:InvokeHarness",
                    "bedrock-agentcore:InvokeAgentRuntime",
                    "bedrock-agentcore:GetHarness"
                ],
                "Resource": [HARNESS_ARN, f"{HARNESS_ARN}/*"]
            },
            {
                "Sid": "BedrockMantleAccess",
                "Effect": "Allow",
                "Action": [
                    "bedrock-mantle:CreateInference",
                    "bedrock-mantle:CallWithBearerToken",
                    "bedrock-runtime:InvokeModel",
                    "bedrock-runtime:Converse",
                    "bedrock-runtime:ConverseStream"
                ],
                "Resource": "*"
            },
            {
                "Sid": "BedrockGuardrailAccess",
                "Effect": "Allow",
                "Action": ["bedrock:ApplyGuardrail"],
                "Resource": f"arn:aws:bedrock:{AWS_REGION}:757912432767:guardrail/{GUARDRAIL_ID}"
            },
            {
                "Sid": "S3DocumentReadAccess",
                "Effect": "Allow",
                "Action": ["s3:GetObject"],
                "Resource": f"arn:aws:s3:::{S3_BUCKET}/*"
            },
            {
                "Sid": "CloudWatchAuditStream",
                "Effect": "Allow",
                "Action": [
                    "logs:CreateLogStream",
                    "logs:PutLogEvents",
                    "logs:DescribeLogStreams"
                ],
                "Resource": f"arn:aws:logs:{AWS_REGION}:757912432767:log-group:/aws/redacted/security-audit:*"
            },
            {
                "Sid": "DynamoDBAuditPersistence",
                "Effect": "Allow",
                "Action": [
                    "dynamodb:PutItem",
                    "dynamodb:Query",
                    "dynamodb:Scan"
                ],
                "Resource": f"arn:aws:dynamodb:{AWS_REGION}:757912432767:table/{AUDIT_DYNAMODB_TABLE}"
            }
        ]
    }

    iam_client.put_role_policy(
        RoleName=ROLE_NAME,
        PolicyName="RedactedBackendExecutionPolicy",
        PolicyDocument=json.dumps(inline_policy)
    )
    print("Attached least-privilege inline policy to role.")
    return role_arn

def build_deployment_package():
    print("Building clean Lambda deployment zip package...")
    BUILD_DIR.mkdir(parents=True, exist_ok=True)
    if ZIP_PATH.exists():
        ZIP_PATH.unlink()

    deps_dir = BUILD_DIR / "lambda_deps"
    if not deps_dir.exists():
        print("Installing manylinux2014_x86_64 dependencies for Python 3.12...")
        subprocess.run(
            [
                sys.executable, "-m", "pip", "install",
                "--platform", "manylinux2014_x86_64",
                "--implementation", "cp",
                "--python-version", "3.12",
                "--only-binary=:all:",
                "--target", str(deps_dir),
                "fastapi", "pydantic", "pydantic-settings",
                "python-dotenv", "mangum", "boto3==1.44.12",
            ],
            check=True,
        )

    with zipfile.ZipFile(ZIP_PATH, "w", zipfile.ZIP_DEFLATED) as z:
        # 1. Add backend code files
        backend_files = [
            "main.py", "agent.py", "authorization.py", "config.py",
            "documents.py", "guardrails.py", "models.py", "audit.py"
        ]
        for bf in backend_files:
            file_path = BACKEND_DIR / bf
            if file_path.exists():
                z.write(file_path, arcname=bf)
        print("Added backend Python modules.")

        # 2. Add bundled documents and agentcore configs
        data_docs_dir = PROJECT_ROOT / "data" / "documents"
        if data_docs_dir.exists():
            for root, _, files in os.walk(data_docs_dir):
                for f in files:
                    full_p = Path(root) / f
                    rel_p = full_p.relative_to(PROJECT_ROOT)
                    z.write(full_p, arcname=str(rel_p).replace("\\", "/"))

        agentcore_sys = PROJECT_ROOT / "agentcore" / "system-instructions.md"
        if agentcore_sys.exists():
            z.write(agentcore_sys, arcname="agentcore/system-instructions.md")

        boundary_res = PROJECT_ROOT / "data" / "boundary_test_results.json"
        if boundary_res.exists():
            z.write(boundary_res, arcname="data/boundary_test_results.json")

        print("Added bundled synthetic data files and manifests.")

        # 3. Add Linux-compatible Python dependencies from build/lambda_deps
        for root, dirs, files in os.walk(deps_dir):
            dirs[:] = [d for d in dirs if not d.endswith(".dist-info") and d != "__pycache__"]
            for f in files:
                full_p = Path(root) / f
                rel_p = full_p.relative_to(deps_dir)
                z.write(full_p, arcname=str(rel_p).replace("\\", "/"))

    size_mb = ZIP_PATH.stat().st_size / (1024 * 1024)
    print(f"Created Lambda deployment zip: {ZIP_PATH} ({size_mb:.2f} MB)")
    return ZIP_PATH

def deploy_lambda_function(lambda_client, s3_client, role_arn, zip_path):
    s3_key = "build/lambda_backend.zip"
    print(f"Uploading {zip_path.stat().st_size / (1024*1024):.2f} MB deployment package to s3://{S3_BUCKET}/{s3_key}...")
    s3_client.upload_file(str(zip_path), S3_BUCKET, s3_key)
    print("S3 upload complete.")

    env_vars = {
        "AGENTCORE_HARNESS_ARN": HARNESS_ARN,
        "AGENTCORE_HARNESS_ID": HARNESS_ID,
        "AGENTCORE_HARNESS_QUALIFIER": "DEFAULT",
        "BEDROCK_MODEL_ID": "openai.gpt-oss-120b",
        "BEDROCK_API_FORMAT": "responses",
        "BEDROCK_GUARDRAIL_ID": GUARDRAIL_ID,
        "BEDROCK_GUARDRAIL_VERSION": "2",
        "S3_DOCUMENTS_BUCKET": S3_BUCKET,
        "DOCUMENT_SOURCE_MODE": "s3",
        "CLOUDWATCH_LOG_GROUP": "/aws/redacted/security-audit",
        "CLOUDWATCH_LOG_STREAM": "backend-security-events",
        "REDACTED_AUTH_SECRET": "prod-secret-redacted-hackathon-2026-builder-center",
        "REDACTED_AUDIT_DB_PATH": "/tmp/audit_events.db",
        "AUDIT_DYNAMODB_TABLE": AUDIT_DYNAMODB_TABLE,
        "REDACTED_CORS_ORIGINS": "*"
    }

    try:
        lambda_client.get_function(FunctionName=FUNCTION_NAME)
        print(f"Function {FUNCTION_NAME} exists. Updating code and configuration...")
        lambda_client.update_function_code(
            FunctionName=FUNCTION_NAME,
            S3Bucket=S3_BUCKET,
            S3Key=s3_key
        )
        time.sleep(5)
        lambda_client.update_function_configuration(
            FunctionName=FUNCTION_NAME,
            Role=role_arn,
            Handler="main.handler",
            Timeout=90,
            MemorySize=512,
            Environment={"Variables": env_vars}
        )
    except lambda_client.exceptions.ResourceNotFoundException:
        print(f"Creating new Lambda function: {FUNCTION_NAME}...")
        lambda_client.create_function(
            FunctionName=FUNCTION_NAME,
            Runtime="python3.12",
            Role=role_arn,
            Handler="main.handler",
            Code={"S3Bucket": S3_BUCKET, "S3Key": s3_key},
            Description="Public API backend for Redacted enterprise document assistant",
            Timeout=90,
            MemorySize=512,
            Publish=True,
            Environment={"Variables": env_vars}
        )
        time.sleep(10)

    print("Lambda function code and configuration deployed successfully.")

def ensure_function_url(lambda_client):
    print("Configuring Lambda Function URL with public access (CORS handled by FastAPI)...")
    try:
        resp = lambda_client.get_function_url_config(FunctionName=FUNCTION_NAME)
        function_url = resp["FunctionUrl"]
        print(f"Existing Function URL found: {function_url}")
        lambda_client.update_function_url_config(
            FunctionName=FUNCTION_NAME,
            AuthType="NONE",
        )
    except lambda_client.exceptions.ResourceNotFoundException:
        resp = lambda_client.create_function_url_config(
            FunctionName=FUNCTION_NAME,
            AuthType="NONE",
        )
        function_url = resp["FunctionUrl"]
        print(f"Created Function URL: {function_url}")

    # Add public invocation permissions (both InvokeFunctionUrl and InvokeFunction)
    try:
        lambda_client.add_permission(
            FunctionName=FUNCTION_NAME,
            StatementId="FunctionURLAllowPublicAccess",
            Action="lambda:InvokeFunctionUrl",
            Principal="*",
            FunctionUrlAuthType="NONE"
        )
        print("Granted public InvokeFunctionUrl permission on Function URL.")
    except lambda_client.exceptions.ResourceConflictException:
        pass

    try:
        lambda_client.add_permission(
            FunctionName=FUNCTION_NAME,
            StatementId="FunctionURLAllowPublicInvoke",
            Action="lambda:InvokeFunction",
            Principal="*",
            InvokedViaFunctionUrl=True
        )
        print("Granted public InvokeFunction permission on Function URL.")
    except lambda_client.exceptions.ResourceConflictException:
        pass

    return function_url

def main():
    session = get_session()
    iam = session.client("iam")
    lam = session.client("lambda", config=Config(connect_timeout=10, read_timeout=120))
    s3 = session.client("s3")

    print(f"=== DEPLOYING REDACTED BACKEND TO AWS LAMBDA ({AWS_REGION}) ===")
    role_arn = ensure_iam_role(iam)
    zip_path = build_deployment_package()
    deploy_lambda_function(lam, s3, role_arn, zip_path)
    url = ensure_function_url(lam)

    print("\n" + "=" * 80)
    print("DEPLOYMENT COMPLETE!")
    print(f"Lambda Function URL: {url}")
    print("=" * 80)

if __name__ == "__main__":
    main()
