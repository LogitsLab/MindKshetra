"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { useLanguage } from "@/components/LanguageProvider";
import { readGuruSeen } from "@/lib/guru-story";
import GuruStory from "@/components/guru/GuruStory";

/**
 * The Om Swami button in the header, and the story it opens.
 *
 * 42 x 42 — the same size as the account control, so the right-hand row stays
 * even. A rounded rectangle rather than a circle on purpose: the account
 * control beside it is round, and two circles read as two avatars, as if this
 * one opened your profile.
 *
 * No brass edge. Brass means "your next step" everywhere else in the app, and
 * on the home page the hero painting sits directly below this button — a brass
 * ring here would put two lit faces in the same two hundred pixels. The dot
 * carries the invitation instead, once, and then the button goes quiet for
 * good.
 *
 * This replaced FluteSwitch in the row. The flute was not dropped: it already
 * had a home in Account settings (FluteSettings), which is why the slot was
 * the cheapest one to take. There is no room to add a control here — on a
 * 1440 viewport there are 22px between the search pill and this slot.
 */
export default function GuruButton() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [unseen, setUnseen] = useState(false);

  // Read after mount: localStorage is not available during SSR, and a dot
  // rendered on the server would flash for people who have already watched.
  useEffect(() => {
    setUnseen(!readGuruSeen());
  }, []);

  // Only a story watched to the end clears the dot. Dismissing early leaves
  // the invitation standing, which is what the dot is for -- and the header
  // survives client navigation, so clearing it here would hide it for the
  // rest of the visit even though nothing was written.
  const close = useCallback(() => {
    setOpen(false);
    setUnseen(!readGuruSeen());
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        // The accessible name has to carry the unseen state: aria-label
        // replaces the element's contents, so a visually hidden span inside
        // is never announced.
        aria-label={unseen ? `${t("guruButtonLabel")} (${t("guruUnseen")})` : t("guruButtonLabel")}
        aria-haspopup="dialog"
        className="guru-btn"
      >
        <Image
          src="/brand/guru-avatar-256.jpg"
          alt=""
          width={42}
          height={42}
          className="guru-btn__face"
        />
        {unseen ? <span className="guru-btn__dot" aria-hidden="true" /> : null}
      </button>
      {open ? <GuruStory onClose={close} /> : null}
    </>
  );
}
