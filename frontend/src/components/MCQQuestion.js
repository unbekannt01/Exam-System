"use client";

function MCQQuestion({ question, answer, onAnswerChange }) {
  return (
    <div className="mcq-question">
      <div className="question-text">{question.question_text}</div>

      <div className="options-container">
        {question.options && question.options.length > 0 ? (
          question.options.map((option) => (
            <label key={option.id} className="option-label">
              <input
                type="radio"
                name={`question-${question.id}`}
                value={option.id}
                checked={answer === option.id}
                onChange={() => onAnswerChange(option.id)}
                className="option-radio"
              />
              <span className="option-text">{option.option_text}</span>
            </label>
          ))
        ) : (
          <p>No options available</p>
        )}
      </div>
    </div>
  );
}

export default MCQQuestion;
