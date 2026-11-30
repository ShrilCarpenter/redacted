import React from 'react'

/**
 * Lightweight, XSS-safe Markdown renderer for assistant responses.
 * Supports paragraphs, bullet lists, bold (**text**), and inline code (`code`).
 * Never uses dangerouslySetInnerHTML.
 */
function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }
    const token = match[0]
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`${match.index}-b`} className="md-strong">
          {token.slice(2, -2)}
        </strong>,
      )
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={`${match.index}-c`} className="md-code">
          {token.slice(1, -1)}
        </code>,
      )
    }
    lastIndex = tokenRegex.lastIndex
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex))
  }
  return nodes
}

export const SafeMarkdown: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  const blocks: React.ReactNode[] = []
  let listItems: string[] = []
  let keyIdx = 0

  const flushList = () => {
    if (listItems.length === 0) return
    blocks.push(
      <ul key={`ul-${keyIdx++}`} className="md-list">
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInline(item)}</li>
        ))}
      </ul>,
    )
    listItems = []
  }

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (!trimmed) {
      flushList()
      continue
    }

    const bulletMatch = /^[-*•]\s+(.*)$/.exec(trimmed)
    if (bulletMatch) {
      listItems.push(bulletMatch[1])
      continue
    }

    flushList()

    const headingMatch = /^#{1,3}\s+(.*)$/.exec(trimmed)
    if (headingMatch) {
      blocks.push(
        <div key={`h-${keyIdx++}`} className="md-heading">
          {renderInline(headingMatch[1])}
        </div>,
      )
      continue
    }

    blocks.push(
      <p key={`p-${keyIdx++}`} className="md-paragraph">
        {renderInline(trimmed)}
      </p>,
    )
  }

  flushList()

  return <div className="md-body">{blocks}</div>
}
