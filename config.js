/* ÜgyPilot – the one place the member price lives.
   Nothing else in the HTML, CSS or strings contains an amount.
   mode "standard"  → price.standard.display, no founding badge
   mode "founding"  → price.founding.display, standard price struck through,
                      and the "Alapító ár" badge when price.founding.badge is true
   There is no URL override. Change `mode` here (or replace this file) to switch. */
window.UGYPILOT_CONFIG = {
  "testMode": true,
  "price": {
    "mode": "standard",
    "standard": { "display": "$30", "amount": 30, "currency": "USD" },
    "founding": { "display": "$19.99", "amount": 19.99, "currency": "USD", "badge": true, "spots": 100 }
  }
};

/* Single API origin. The site is static on GitHub Pages and calls this Worker. */
window.UGYPILOT_API = "https://ugypilot.knoel99-morcik.workers.dev";
