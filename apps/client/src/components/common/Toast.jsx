import Alert from './Alert'

// Di mobile diletakkan di atas tombol chatbot dan bar pesanan agar tidak saling menutupi.
function Toast({ alert, onClose }) {
  if (!alert) return null

  return (
    <div className="fixed inset-x-4 bottom-22 z-50 sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:-translate-x-1/2">
      <Alert
        type={alert.type}
        message={alert.message}
        onClose={onClose}
        className="shadow-lg"
      />
    </div>
  )
}

export default Toast
