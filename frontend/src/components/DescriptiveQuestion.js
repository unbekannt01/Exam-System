"use client";

import "./DescriptiveQuestion.css";

function DescriptiveQuestion({ question, answer, onAnswerChange, feedback }) {
  const wordCount = answer
    .split(/\s+/)
    .filter((word) => word.length > 0).length;
  const charCount = answer.length;
  const minWords = question.min_words || 50;
  const maxWords = question.max_words || 1000;

  const getWordCountStatus = () => {
    if (wordCount < minWords) return "insufficient";
    if (wordCount > maxWords) return "excessive";
    return "good";
  };

  return (
    <div className="descriptive-question">
      <div className="question-text">{question.question_text}</div>
      <div className="editor-container">
        <div className="editor-header">
          <span className="editor-title">Answer Box</span>
          <span className={`char-count ${getWordCountStatus()}`}>
            {charCount} chars | {wordCount} words
            {minWords && maxWords && ` (${minWords}-${maxWords})`}
          </span>
        </div>
        <textarea
          className="answer-textarea"
          value={answer}
          onChange={(e) => onAnswerChange(e.target.value)}
          placeholder={`Write your detailed answer here. Explain your thoughts clearly and comprehensively...\n\nMinimum ${minWords} words | Maximum ${maxWords} words`}
          rows={12}
          spellCheck="true"
        />
        <div className="word-count-indicator">
          <div className="progress-bar">
            <div
              className={`progress-fill ${getWordCountStatus()}`}
              style={{
                width: `${Math.min(100, (wordCount / (maxWords || 500)) * 100)}%`,
              }}
            ></div>
          </div>
        </div>
      </div>

      <div className="guidelines">
        <h4>✎ Formatting Guidelines:</h4>
        <ul>
          <li>Answer the question completely and clearly</li>
          <li>Use proper grammar and spelling (this will be checked)</li>
          <li>Provide examples where applicable to strengthen your answer</li>
          <li>Structure your answer logically with clear paragraphs</li>
          <li>
            Word count: {minWords}-{maxWords} words recommended
          </li>
        </ul>
      </div>

      {feedback && (
        <div className="feedback-display">
          <h4>📝 Admin Feedback:</h4>
          <div className="feedback-content">
            <p>{feedback.feedback}</p>
            <div className="feedback-meta">
              <span className="feedback-score">
                Score: {feedback.points_awarded} pts
              </span>
              <span className={`feedback-status ${feedback.status}`}>
                {feedback.status}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DescriptiveQuestion;
