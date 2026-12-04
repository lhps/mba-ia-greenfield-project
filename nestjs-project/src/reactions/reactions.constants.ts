/** Like/dislike value shared by video and comment reactions (phase-06 TD-01). */
export const REACTION_VALUE = {
  LIKE: 'like',
  DISLIKE: 'dislike',
} as const;

export type ReactionValue =
  (typeof REACTION_VALUE)[keyof typeof REACTION_VALUE];

/** Postgres enum type shared by `video_reactions.value` and `comment_reactions.value`. */
export const REACTION_VALUE_ENUM_NAME = 'reaction_value';
