import { Tactics } from '../combat/tactics.mjs'
import { bindCommandsGuidance } from '../commands/guidance.mjs'
import { Guide } from '../guide/coach.mjs'
import { bindGuideFirstRound } from '../guide/first-round.mjs'
import { localPlan, openings } from '../guide/opening-plans.mjs'
import { learnLocate, learnStart } from '../guide/practice.mjs'
import { Compass } from '../guide/strategy.mjs'
import { clearLesson, refreshLesson } from '../guide/unlocks.mjs'
import { Harbour } from '../harbour.mjs'
import { bindMapCamera } from '../map/camera.mjs'
import { bindMapMovePreview } from '../map/move-preview.mjs'
import { navigation } from '../map/navigation.mjs'
import { SafeTap, bindMapSafeTap } from '../map/safe-tap.mjs'
import { bindMapScout } from '../map/scout.mjs'
import { bell } from '../online/bell.mjs'
import { bindOnlineInvitation } from '../online/invitation.mjs'
import { Sail, bindOnlinePlanning } from '../online/planning.mjs'
import { Film, bindOnlineReplay } from '../online/replay.mjs'
import { PlanDesk, bindOnlineReview } from '../online/review.mjs'
import { Stands, bindOnlineSpectator } from '../online/spectator.mjs'
import { bindOnlineWaiting } from '../online/waiting.mjs'
import { bindOrdersCommit, commit } from '../orders/commit.mjs'
import { bindPersistenceLocal } from '../persistence/local.mjs'
import { research } from '../research/tree.mjs'
import { bindRuntimeSelection } from './selection.mjs'
import { bindRuntimeSelectors } from './selectors.mjs'
import { bindRuntimeTurns, finish } from './turns.mjs'
import { bindSettlementsGrowth } from '../settlements/growth.mjs'
import { bindSettlementsTrain } from '../settlements/train.mjs'
import { bindSetupPassPlay } from '../setup/pass-play.mjs'
import { bindSpectatePlayback, cameraDeck } from '../spectate/playback.mjs'
import { Table, bindTable } from '../table.mjs'
import { bindTransport, submitTurn, useTable } from '../transport.mjs'
import { bindUiDialogs } from '../ui/dialogs.mjs'
import { hud } from '../ui/hud.mjs'
import { bindUiMenu } from '../ui/menu.mjs'
import { card } from '../ui/selection.mjs'
import { unitInfo } from '../units/details.mjs'

// Compose the application once. Lower-level views declare their callbacks
// locally instead of importing the controllers which render them.
export function connectViews() {
  bindRuntimeSelectors({ Sail })
  bindMapCamera({ Stands, Tactics, Film, Guide, SafeTap, navigation, learnLocate })
  bindMapSafeTap({ Guide })
  bindUiDialogs({ Guide, bell })
  bindPersistenceLocal({ Harbour })
  bindRuntimeSelection({ Guide, hud, card, clearLesson, refreshLesson, cameraDeck })
  bindMapScout({ commit })
  bindSpectatePlayback({ finish })
  bindOrdersCommit({ Guide, PlanDesk, finish, submitTurn })
  bindGuideFirstRound({ Guide })
  bindMapMovePreview({ Guide })
  bindUiMenu({ Guide })
  bindSettlementsTrain({ Sail })
  bindOnlinePlanning({ Table, Compass, Guide, localPlan, openings, research })
  bindOnlineReview({ Table, Film, Guide })
  bindOnlineWaiting({ unitInfo })
  bindOnlineInvitation({ Harbour })
  bindSetupPassPlay({ finish })
  bindSettlementsGrowth({ Guide })
  bindOnlineSpectator({ Film })
  bindOnlineReplay({ Table })
  bindRuntimeTurns({ submitTurn })
  bindTable({ Harbour, useTable })
  bindTransport({ Harbour })
  bindCommandsGuidance({ learnStart })
}
