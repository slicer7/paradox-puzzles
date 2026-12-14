import { useEffect, useState } from "react";
import { Gift, Truck, Snowflake } from "lucide-react";
import { HOLIDAY, holidayBannerActive, offerDescription, christmasSaleActive } from "@/lib/offers";

/** Thin offer strip above the nav. On phones the messages rotate; on desktop they sit side by side. */
export const AnnouncementBar = () => {
  const messages = [
    ...(holidayBannerActive()
      ? [{ icon: Gift, text: `Order by ${HOLIDAY.label} for Christmas delivery` }]
      : []),
    {
      icon: christmasSaleActive() ? Snowflake : Truck,
      text: christmasSaleActive() ? "Christmas Sale · 50% off everything · Ends Dec 25" : offerDescription(),
    },
  ];
  const [i, setI] = useState(0);

  useEffect(() => {
    if (messages.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % messages.length), 4500);
    return () => clearInterval(t);
  }, [messages.length]);

  return (
    <div className={`h-8 text-[11px] sm:text-[13px] font-body font-semibold ${christmasSaleActive() ? "christmas-announcement" : "bg-primary text-primary-foreground"}`}>
      {/* Mobile: one message at a time */}
      <div className="sm:hidden relative h-full flex items-center justify-center px-3">
        {messages.map(({ icon: Icon, text }, idx) => (
          <span
            key={text}
            className={`absolute inset-x-2 justify-center text-center inline-flex items-center gap-1.5 transition-opacity duration-500 ${
              idx === i ? "opacity-100" : "opacity-0"
            }`}
            aria-hidden={idx !== i}
          >
            <Icon className="w-3.5 h-3.5 flex-shrink-0" />
            {text}
          </span>
        ))}
      </div>
      {/* Desktop: all messages */}
      <div className="hidden sm:flex h-full items-center justify-center gap-8 px-4">
        {messages.map(({ icon: Icon, text }) => (
          <span key={text} className="inline-flex items-center gap-1.5">
            <Icon className="w-3.5 h-3.5" />
            {text}
          </span>
        ))}
      </div>
    </div>
  );
};
