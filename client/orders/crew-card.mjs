// The board handles moves and targeting. The card only offers choices this
// particular crew can make, using the options supplied by this seat's rules.
// Blocked work stays visible as a cost hint, never a button that cannot commit.
export function crewOrders(orders, afford) {
  const direct = []
  let evolutionCount = 0,
    promotion = false,
    portUpgrade = false,
    project = false,
    flight = false,
    raid = false,
    landing = false,
    attack = false,
    work = null,
    shortage = null
  for (const order of orders) {
    switch (order.k) {
      case 'go':
        if (order.land) landing = true
        break
      case 'hit':
        attack = true
        break
      case 'signal':
        break // Scouting lives on the world map and in the crew's full orders.
      case 'promote':
        promotion = true
        break
      case 'evolve':
        if (afford(order)) evolutionCount++
        break
      case 'charter':
        portUpgrade = true
        break
      case 'fly':
        if (afford(order)) {
          flight = true
          if (order.raid) raid = true
        }
        break
      default:
        if (!afford(order)) {
          shortage ??= order
        } else if (order.k === 'project') project = true
        else if (order.k === 'build' || order.k === 'upgrade') work = order
        else direct.push(order)
    }
  }
  // Never imply there is only one kind of project when the player has a choice.
  if (shortage?.k === 'project') shortage = null
  if (shortage?.k === 'light' && direct.some((a) => a.k === 'light')) shortage = null
  return {
    direct,
    evolutionCount,
    promotion,
    portUpgrade,
    project,
    flight,
    raid,
    landing,
    attack,
    work,
    shortage,
  }
}
