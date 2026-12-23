/* The four captains use the same legal orders and costs as the player. */
const { studyPaths, orders, build } = require('./ai/orders.cjs')
const { lookout, posture, approach } = require('./ai/strategy.cjs')
const { plan } = require('./ai/plan.cjs')
const { research } = require('./ai/research.cjs')
module.exports = { studyPaths, lookout, posture, plan, orders, build, research, approach }
