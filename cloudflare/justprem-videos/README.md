# The video storage and Level 2

The Worker `justprem-videos` only hands out names that its first line, `KEY`, allows. Level 2 needs one more name there:

```js
const KEY = /^(?:full\/en\/0[1-5]\.[01]\d\.mp4|full\/en\/l2-0[1-9]\.[0-4]\d\.mp4|(?:soft2?\/)?(?:en|en-small|es|fr|it|de|ru|zh)\/0[1-5]\.[01]\d\.mp4|pdf\/(?:en|es|fr|it|de|ru|zh-Hans|zh-Hant)\/[1-5][\d.-]*\.pdf)$/;
```

Nothing else in the Worker changes. Put it in place first, then the function `supabase/functions/lesson-video`, then the website.
The video of lesson 1.2 of Level 2 is `full/en/l2-01.02.mp4`, and its row in `lessons` has the id `l2-1.2`.
