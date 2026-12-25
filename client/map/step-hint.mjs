// Use only the move offered to this player. No copy of the board or speculative reveal.
export function stepHint(step) {
  const n = step.path.length
  const action =
    step.stop || step.guided
      ? 'Move only'
      : step.pilot
        ? 'Gather on landing'
        : n > 1 && !step.stride
          ? 'Fish only'
          : 'Can still act'
  const verb = step.land ? 'Land' : step.board ? 'Board' : step.road ? 'Road' : ''
  return (verb ? verb + ' · ' : '') + n + (n === 1 ? ' step' : ' steps') + ' · ' + action
}
