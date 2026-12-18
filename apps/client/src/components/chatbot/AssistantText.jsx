function AssistantText({ content }) {
  const blocks = String(content).split('\n\n')

  return (
    <div className="space-y-2 px-1 text-sm leading-relaxed text-foreground">
      {blocks.map((block, blockIndex) => {
        const lines = block.split('\n').filter((line) => line.trim() !== '')
        const isBulletList =
          lines.length > 0 && lines.every((line) => line.trim().startsWith('- '))

        if (isBulletList) {
          return (
            <ul key={blockIndex} className="list-disc space-y-1 pl-5">
              {lines.map((line, lineIndex) => (
                <li key={lineIndex}>{line.trim().slice(2)}</li>
              ))}
            </ul>
          )
        }

        return (
          <p key={blockIndex} className="whitespace-pre-wrap">
            {block}
          </p>
        )
      })}
    </div>
  )
}

export default AssistantText
