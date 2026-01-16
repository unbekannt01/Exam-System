import "./ExamProgressBar.css"

function ExamProgressBar({ currentQuestion, totalQuestions, answeredCount }) {
  const progress = ((currentQuestion + 1) / totalQuestions) * 100
  const answeredPercent = (answeredCount / totalQuestions) * 100

  return (
    <div className="progress-container">
      <div className="progress-stats">
        <span>
          Question {currentQuestion + 1} of {totalQuestions}
        </span>
        <span>{answeredCount} answered</span>
      </div>
      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${progress}%` }}></div>
      </div>
      <div className="progress-answered" style={{ width: `${answeredPercent}%` }}></div>
    </div>
  )
}

export default ExamProgressBar
