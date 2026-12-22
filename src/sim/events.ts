import type { BuildingDef, EquipmentDef, EraDef, TurretDef } from '@/content/types';
import type { Team } from './types';
import type { Base, Outpost, Projectile, Target, Unit } from './world';

/**
 * Everything the simulation announces to the outside world.
 *
 * Events describe what *happened*; they never ask for anything. Listeners
 * (visual effects, HUD, future sound and statistics) must not modify the world
 * from inside a handler.
 */
export interface SimEvents {
  /** A new wave was launched: every building queued its units. */
  waveLaunched: { number: number };
  /** A unit left its base and entered the field. */
  unitSpawned: { unit: Unit };
  buildingBuilt: { team: Team; plot: number; def: BuildingDef };
  buildingUpgraded: { team: Team; plot: number; def: BuildingDef; level: number };
  buildingEquipped: { team: Team; plot: number; def: BuildingDef; equipment: EquipmentDef };
  buildingSold: { team: Team; plot: number; def: BuildingDef; refund: number };
  /** A unit or structure lost hit points. `x`/`height` locate the impact. */
  damaged: { target: Target; amount: number; x: number; height: number };
  /** A unit was killed. `gold`/`xp` are what the killer's side received. */
  unitDied: { unit: Unit; killer: Team; gold: number; xp: number };
  projectileFired: { projectile: Projectile };
  /** A projectile reached its aim point. `hit` is false when it struck nothing. */
  projectileLanded: { projectile: Projectile; hit: boolean };
  turretBought: { team: Team; slot: number; def: TurretDef };
  turretSold: { team: Team; slot: number; def: TurretDef; refund: number };
  turretSlotBought: { team: Team; slot: number };
  eraChanged: { team: Team; era: EraDef };
  /** An outpost's wall was broken: the lane behind it is open, and its tower is gone. */
  outpostDestroyed: { outpost: Outpost };
  baseDestroyed: { base: Base };
  gameOver: { winner: Team };
}
