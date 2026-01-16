"use client"

import "./QuestionCard.css"

function QuestionCard({ question, answer, onAnswerChange }) {
  return (
    <div className="question-card">
      <div className="question-header">
        <h3>{question.question_text}</h3>
        <span className="question-type">{question.question_type.toUpperCase()}</span>
      </div>

      <div className="question-body">
        {question.question_type === "mcq" && (
          <div className="options">
            {question.options?.map((option) => (
              <label key={option.id} className="option-label">
                <input
                  type="radio"
                  name={`q-${question.id}`}
                  value={option.id}
                  checked={answer === option.id}
                  onChange={() => onAnswerChange(option.id)}
                />
                <span>{option.option_text}</span>
              </label>
            ))}
          </div>
        )}

        {(question.question_type === "descriptive" || question.question_type === "coding") && (
          <textarea
            className="answer-textarea"
            placeholder={`Enter your ${question.question_type} answer here...`}
            value={answer || ""}
            onChange={(e) => onAnswerChange(e.target.value)}
          />
        )}
      </div>
    </div>
  )
}

export default QuestionCard
