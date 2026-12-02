export type GemColor = "r" | "g" | "w" | "b";
export type GemDiscriminator = "alt_x" | "alt_y";
export type GemReleaseState = "released" | "unreleased" | "legacy";
export type GemStatType =
  | "float"
  | "constant"
  | "additional"
  | "implicit"
  | "flag";
export type GemCooldownBypassType =
  | "expend_frenzy_charge"
  | "expend_power_charge"
  | "expend_endurance_charge";

export interface GemCosts {
  Mana?: number;
  Life?: number;
  ManaPerMinute?: number;
  ManaPercent?: number;
  ManaPercentPerMinute?: number;
  ES?: number;
}

export interface GemStatRequirements {
  int?: number;
  str?: number;
  dex?: number;
  [key: string]: number | undefined;
}

export interface GemStat {
  value?: number;
  id?: string;
  type?: GemStatType;
}

export interface GemPerLevelReservations {
  mana_flat?: number;
  mana_percent?: number;
}

export interface GemPerLevel {
  costs?: GemCosts;
  experience?: number;
  required_level?: number;
  stat_requirements?: GemStatRequirements;
  stat_text?: Record<string, string>;
  stats?: Array<GemStat | null>;
  reservations?: GemPerLevelReservations;
  damage_effectiveness?: number;
  damage_multiplier?: number;
  cooldown?: number;
  cost_multiplier?: number;
  stored_uses?: number;
}

export interface GemActiveSkill {
  description: string;
  display_name: string;
  id: string;
  is_manually_casted: boolean;
  is_skill_totem: boolean;
  stat_conversions: Record<string, string>;
  types?: string[];
  weapon_restrictions: string[];
  skill_totem_life_multiplier?: number;
  minion_types?: string[];
}

export interface GemBaseItem {
  display_name: string;
  experience_type: string;
  id: string;
  max_level: number;
  release_state: GemReleaseState;
}

export interface GemQuestReward {
  act: number;
  classes: string[];
  quest: string;
}

export interface GemQualityStat {
  stat: string;
  stats: Record<string, number>;
}

export interface GemStaticReservations {
  mana_percent?: number;
  life_percent?: number;
  mana_flat?: number;
}

export interface GemVaal {
  souls: number;
  stored_uses: number;
}

export interface GemStatic {
  crit_chance?: number;
  damage_effectiveness?: number;
  quality_stats: GemQualityStat[];
  stat_requirements?: GemStatRequirements;
  stat_text?: Record<string, string>;
  stats?: Array<GemStat | null>;
  cooldown?: number;
  stored_uses?: number;
  required_level?: number;
  attack_speed_multiplier?: number;
  costs?: GemCosts;
  cost_multiplier?: number;
  reservations?: GemStaticReservations;
  experience?: number;
  damage_multiplier?: number;
  vaal?: GemVaal;
  cooldown_bypass_type?: GemCooldownBypassType;
}

export interface GemSupportGem {
  allowed_types?: string[];
  excluded_types?: string[];
  letter: string;
  supports_gems_only: boolean;
  support_name?: string;
  support_text?: string;
  added_types?: string[];
  added_minion_types?: string[];
}

export interface GemEntry {
  active_skill?: GemActiveSkill;
  base_item?: GemBaseItem;
  cast_time?: number;
  color: GemColor;
  display_name?: string;
  is_support: boolean;
  per_level: Record<string, GemPerLevel>;
  quest_reward?: GemQuestReward;
  stat_translation_file: string;
  static: GemStatic;
  tags?: string[];
  tooltip_order?: string[];
  discriminator?: GemDiscriminator;
  secondary_granted_effect?: string;
  support_gem?: GemSupportGem;
}

export type GemsMap = Record<string, GemEntry>;
