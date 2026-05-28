# MEMORY

- Accepted coverage slice: 570ddc1 expanded founder-relevant food coverage with local anchors plus USDA runtime metadata
- Accepted parity fix: c5b4f13 fixed Quick Meal runtime-only USDA resolution for Ukrainian/common alias input
- Root cause was canonical-only USDA candidate acceptance in shared runtime scoring, not a bad coverage strategy
- Quick Meal and Food Search now use the same effective runtime USDA searchable surface: canonicalName + displayName + aliases
