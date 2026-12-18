export default function ({ setStateValue, parentElement }) {
  if (window.parent === window) return
  const origin = window.location.origin
  function receive(event) {
    if (event.origin !== origin || event.source !== window.parent) return
    if (event.data?.type !== 'agentris:summary') return
    const snapshot = JSON.stringify(event.data.summary)
    if (snapshot !== parentElement.lastSummary) {
      parentElement.lastSummary = snapshot
      setStateValue('summary', event.data.summary)
    }
    window.parent.postMessage({ type: 'agentris:shown' }, origin)
  }
  window.addEventListener('message', receive)
  window.parent.postMessage({ type: 'agentris:ready' }, origin)
  return () => window.removeEventListener('message', receive)
}
