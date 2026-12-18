// Menebalkan bagian teks yang diapit ** supaya nama tombol dan menu mudah dikenali.
function Emphasis({ text }) {
  return (
    <>
      {text.split('**').map((part, index) =>
        index % 2 === 1 ? (
          <strong key={index} className="font-semibold text-foreground">
            {part}
          </strong>
        ) : (
          part
        ),
      )}
    </>
  )
}

export default Emphasis
