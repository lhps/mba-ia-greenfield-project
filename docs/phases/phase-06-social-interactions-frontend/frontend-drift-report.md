---
kind: drift-report
phase: phase-06-social-interactions-frontend
plan_mtime: "2026-12-04T13:11:14-03:00"
---

# phase-06-social-interactions-frontend — Drift Report

## Screen: watch-social — audited at SI-06.13.0 (2026-12-24)

**Quick scan:** 4 alinhado · 2 drift menor · 1 drift relevante · 0 ausente

- Button (`button.tsx`) → `drift menor`
- ReactionButtons (`reaction-buttons.tsx`) → `drift menor` (3 changes)
- ThumbUpIcon (`thumb-up-icon.tsx`) → `alinhado`
- ThumbDownIcon (`thumb-down-icon.tsx`) → `alinhado`
- FilterListIcon (`filter-list-icon.tsx`) → `alinhado`
- Textarea (`textarea.tsx`) → `drift relevante`
- Avatar (`avatar.tsx`) → `alinhado`

### next-frontend/components/ui/button.tsx — Button

- **Status:** drift menor
- **Decision:** `auto-Edit`
  - retune radius: sm — rounded-[var(--radius-3)] → rounded-[var(--radius-full)] (Figma "Subscribe" instance 156:3972 = `Variant=default, Size=sm`, Content radius 999px; padding px-4 py-2, Label/MD and min-w-20 already match. Only other `sm` caller is this phase's `alert-dialog.tsx`)
- **Prior:** _(none)_

### next-frontend/components/social/reaction-buttons.tsx — ReactionButtons

- **Status:** drift menor
- **Decision:** `auto-Edit`
  - retune padding: md like side — px-4 py-2 → pl-2.5 pr-4 py-2 (Figma "like counter" 152:2462 pl 10px / pr ~16px; 24px icon + 8px gap already match)
  - retune padding: md dislike side — px-4 py-2 → pl-1.5 pr-3 py-2 (Figma "dislike button" 152:2470 pl 6px / pr 11px)
  - retune sm count color: like-count — inherits text-foreground → text-muted-foreground (Figma comment count 158:3876 `--muted-foreground`, Caption 12/18; icons stay foreground)
- **Prior:** _(none)_

### next-frontend/components/icons/thumb-up-icon.tsx — ThumbUpIcon

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** _(none)_

### next-frontend/components/icons/thumb-down-icon.tsx — ThumbDownIcon

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** _(none)_

### next-frontend/components/icons/filter-list-icon.tsx — FilterListIcon

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** _(none)_

### next-frontend/components/ui/textarea.tsx — Textarea

- **Status:** drift relevante
- **Decision:** `auto-Edit`
  - +variant 'underline' from Figma demand — Figma "Comment input" 158:3860 draws a bottom-border-only field (`border-b border-input`, no fill, no radius, no horizontal padding, Body/LG 16/24, muted placeholder); the Figma node exposes no variant property, so the name describes the drawn shape. Default variant keeps the current boxed style
- **Prior:** _(none)_

### next-frontend/components/ui/avatar.tsx — Avatar

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** _(none)_

## Screen: subscriptions — audited at SI-06.14.0 (2026-12-24)

**Quick scan:** 3 alinhado · 2 drift menor · 1 drift relevante · 0 ausente

- SubscribedChannels (`subscribed-channels.tsx`) → `drift menor` (4 changes)
- SubscriptionFeed (`subscription-feed.tsx`) → `drift menor` (1 change)
- VideoCard (`video-card.tsx`) → `drift relevante`
- Avatar (`avatar.tsx`) → `alinhado`
- Spinner (`spinner.tsx`) → `alinhado`
- Button (`button.tsx`) → `alinhado`

### next-frontend/components/subscriptions/subscribed-channels.tsx — SubscribedChannels

- **Status:** drift menor
- **Decision:** `auto-Edit`
  - retune row box: channel link — px-3 py-1.5 → h-9.5 px-3.5 (Figma channel row I152:1588;62:1673 h 38px, px 14px, radius 8px already matches `--radius-2`)
  - retune row gap: channel link — gap-6 → gap-7 (Figma avatar→name gap `--spacing-7` 28px)
  - retune list gap: `<ul>` — no gap → gap-2 (Figma rows stacked with `--spacing-2` 8px, I152:1588;62:1672)
  - retune section gap: `<section>` — gap-2 → gap-3.5 (Figma section I152:1588;62:1669 gap/padding 14px; heading H3 18/28 already matches `text-h3`)
- **Prior:** _(none)_

### next-frontend/components/subscriptions/subscription-feed.tsx — SubscriptionFeed

- **Status:** drift menor
- **Decision:** `auto-Edit`
  - retune cards: VideoCard — default list variant → `variant="grid"` (Figma feed grid 149:710 renders VideoCard default/with-avatar instances 149:650…152:1479; grid gaps gap-x-6 / gap-y-10 already match 24px / 40px)
- **Prior:** _(none)_

### next-frontend/components/video/video-card.tsx — VideoCard

- **Status:** drift relevante
- **Decision:** `auto-Edit`
  - +variant 'grid' from Figma demand — Figma VideoCard 143:2505 `Layout=default` (instance 149:650): vertical stack gap-4, thumbnail aspect-video radius `--radius-4` (16px) with the duration badge kept (TD-04 revision), row gap-3.5 with 40px channel avatar (Avatar md, initials) + text column gap-2: title Body/LG 2-line clamp foreground, channel name Body/LG muted, meta "{views} • {date}" Body/LG muted. Existing horizontal layout stays as `variant="list"` (default) for the watch sidebar. Verified badge I149:650;143:2519 not implemented (no capability)
- **Prior:** _(none)_

### next-frontend/components/ui/avatar.tsx — Avatar

- **Status:** alinhado
- **Decision:** `skip`
  - Channel rows draw 26px (I152:1588;62:1675) vs `sm` 24px — within DS tolerance; card avatar 40px = `md`
- **Prior:** `skip` at watch-social (SI-06.13.0) — consistent

### next-frontend/components/ui/spinner.tsx — Spinner

- **Status:** alinhado
- **Decision:** `skip`
  - ProgressCircular 149:1185 maps to `Spinner size="sm"` inside the "Show more" Button
- **Prior:** _(none)_

### next-frontend/components/ui/button.tsx — Button

- **Status:** alinhado
- **Decision:** `skip`
  - "Show more" uses `variant="secondary" size="sm"`, which already carries the radius-full retune from SI-06.13.0
- **Prior:** `auto-Edit` (sm radius → radius-full) at watch-social (SI-06.13.0) — no CONFLICT, already applied
