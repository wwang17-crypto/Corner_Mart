# 巷口小舖 Corner Mart

A nostalgic convenience-store management game in the browser (original game; hand-painted isometric art generated with Gemini).

Play: https://wwang17-crypto.github.io/Corner_Mart/

- Order stock (arrives 6:00 the next morning, or express in 2 hours), put it on shelves, fridges, the fresh chiller, freezer, hot-food case and news rack.
- Set prices, rearrange the floor, hire clerks for day / evening shifts, keep the shop clean.
- Customers (office workers, students, grandmas, builders, kids, night owls) want different things at different hours and in different weather.
- Staff have stamina / speed / charm, an inborn trait (good and bad side), levels and experience; each level-up picks 1 of 3 skills
  (fast checkout, auto restock, barista, fresh-food keeper, warm welcome, night owl). Training costs money and a shift. Working every day tires them.
  The staff screen shows each shift's till / restock / service coverage and fixed costs vs recent gross profit before you hire.
- Customers' thought bubbles (too pricey, sold out, line too long, likes the new item) group repeats as ×n; the end-of-day report lists the top 3
  complaints with what to do, missed sales and the money lost, and what each clerk's skills contributed.
- Festivals (Valentine's day 8, Dragon Boat day 16, Mid-Autumn day 24): festival goods sell big around the day, with a suggested order
  2-3 days ahead; leftovers are marked down to half price afterwards.
- Order sheet: shortages pinned on top, "fill to target", today's and yesterday's sales, case rounding shown with the extra cost.
- Fresh food expires, a rival store opens on day 8, random events shake things up. 30 days, three goals, a final grade. Easy or standard difficulty.
- Opening checklist, weekly profit and loss with gross profit by category; any open panel pauses the clock.
- One-day sales (20% off one item, flyers NT$500), scouting the rival (their share, prices, tomorrow's sale), a 30-day calendar, floor and wall colour schemes.
- Training is a course day (half pay); the stat and level come at closing. The shift summary shows checkout speed and restocking hands as numbers.
- Layout matters: goods by the door or the till sell 20% more (and people in line grab things by the till); a layout that makes customers walk the long way round to pay annoys them. Small, standard and long shelves; three saved layouts.
- Little helpers: plants (less litter), recycling bins, a lucky cat (+4% customers), a tasting table (new items sell more). A varied range brings more customers; one product carrying the shop fades past 40% of sales.
- Wholesale prices move up to ±10% a week, with next week's list shown ahead. Mornings want charm, evenings stamina: a good match works 10% better.
- Three small tasks a day with a bonus; automatic nightly ordering and evening markdowns; the rival's daily share and specials; an end-of-month ranking with a title. Hidden clerk and a few old-style codes in the menu.
- Sounds (synthesised): door chime, scanner beep and till, shelf filled, day-end jingle, level-up; a sound switch on the top bar.

Controls: click furniture to restock / change products, Space pauses, 1-4 set the speed, R rotates while placing, Esc cancels.

Files: `index.html`, `src/` (data, sim, render, ui, audio, main), `assets/` (Gemini art), `assets_data.js` (built by `tools/build_assets.py`), `tools/gemini_gen.py` (art prompts).
