"use client"

function DescriptiveQuestion({ question, answer, onAnswerChange }) {
  const wordCount = answer.split(/\s+/).filter((word) => word.length > 0).length
  const charCount = answer.length

  return (
    <div className="descriptive-question">
      <div className="editor-container">
        <div className="editor-header">
          <span>Answer Box</span>
          <span className="char-count">
            {charCount} chars | {wordCount} words
          </span>
        </div>
        <textarea
          className="answer-textarea"
          value={answer}
          onChange={(e) => onAnswerChange(e.target.value)}
          placeholder="Write your detailed answer here. Explain your thoughts clearly and comprehensively..."
          rows={12}
          spellCheck="true"
        />
      </div>

      <div className="guidelines">
        <h4>Guidelines:</h4>
        <ul>
          <li>Answer the question completely and clearly</li>
          <li>Use proper grammar and spelling</li>
          <li>Provide examples where applicable</li>
          <li>Structure your answer logically</li>
        </ul>
      </div>
    </div>
  )
}

export default DescriptiveQuestion
