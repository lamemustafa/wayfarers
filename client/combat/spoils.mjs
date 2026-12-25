// A rival who survives and hits back earns XP during your turn, so the forecast says so before the strike.
function rivalXp(strike, rival) {
  if (!rival || strike.kill || !strike.back) return ''
  const ready = rival.rank < 2 && rival.xp + 1 >= 2
  return `<p>They earn 1 battle XP for hitting back${ready ? ' and can choose a promotion on their turn' : ''}.</p>`
}

export { rivalXp }
