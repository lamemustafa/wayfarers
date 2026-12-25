// Use only the move offered to this player. No copy of the board or speculative reveal.
// The job, when known, is the same answer the tile's own mark gives.
export function stepHint(step, job) {
  const n = step.path.length
  const action = job
    ? job.text
    : step.stop || step.guided
      ? 'Move only'
      : step.pilot
        ? 'Gather on landing'
        : n > 1 && !step.stride
          ? 'Fish only'
          : 'Can still act'
  const verb = step.land ? 'Land' : step.board ? 'Board' : step.road ? 'Road' : ''
  return (verb ? verb + ' · ' : '') + n + (n === 1 ? ' step' : ' steps') + ' · ' + action
}
