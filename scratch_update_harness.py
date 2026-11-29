"""Update harness timeout and test invocation."""
import boto3
import json
import time
import uuid
from botocore.config import Config

session = boto3.Session(profile_name="redacted", region_name="ap-southeast-2")
ctrl = session.client("bedrock-agentcore-control", config=Config(connect_timeout=10, read_timeout=30))

harness_id = "redacted_document_assistant-uGYRIUY19R"

# Update harness timeout to 300s
resp = ctrl.update_harness(
    harnessId=harness_id,
    timeoutSeconds=300,
)
h = resp["harness"]
print("Harness updated: status=" + h["status"])

# Wait for READY
for i in range(30):
    cur = ctrl.get_harness(harnessId=harness_id)["harness"]
    st = cur["status"]
    print("  [" + str(i) + "] status=" + st)
    if st == "READY":
        print("Harness is READY")
        break
    if "FAILED" in st:
        print("FAILED: " + str(cur.get("failureReason")))
        break
    time.sleep(5)
else:
    print("WARNING: Harness did not reach READY in 150s")
    exit(1)

# Now test a simple invocation
print("\n--- Testing invoke_harness ---")
data_client = session.client(
    "bedrock-agentcore",
    config=Config(connect_timeout=10, read_timeout=300, tcp_keepalive=True),
)
harness_arn = "arn:aws:bedrock-agentcore:ap-southeast-2:757912432767:harness/redacted_document_assistant-uGYRIUY19R"
session_id = "test-invoke-" + uuid.uuid4().hex
if len(session_id) < 33:
    session_id = session_id.ljust(33, "0")

try:
    resp = data_client.invoke_harness(
        harnessArn=harness_arn,
        qualifier="DEFAULT",
        runtimeSessionId=session_id,
        messages=[{"role": "user", "content": [{"text": "Say hello."}]}],
        timeoutSeconds=120,
        maxIterations=2,
        maxTokens=200,
    )
    text_parts = []
    stop_reason = None
    for event in resp.get("stream", []):
        if "contentBlockDelta" in event:
            delta = event["contentBlockDelta"].get("delta", {})
            if "text" in delta:
                text_parts.append(delta["text"])
        elif "messageStop" in event:
            stop_reason = event["messageStop"].get("stopReason")
        elif "runtimeClientError" in event:
            print("RUNTIME ERROR: " + str(event["runtimeClientError"]))
        elif "internalServerException" in event:
            print("INTERNAL ERROR: " + str(event["internalServerException"]))

    print("Stop reason: " + str(stop_reason))
    print("Response text: " + "".join(text_parts)[:500])
    if stop_reason == "timeout_exceeded":
        print("STILL TIMING OUT - need further investigation")
    elif stop_reason in ("end_turn", "max_tokens"):
        print("SUCCESS - Harness is generating model responses!")
    else:
        print("Stop reason: " + str(stop_reason))
except Exception as exc:
    print("invoke_harness failed: " + str(exc))
