// Displays the uploaded meeting flier image, or a clean placeholder until uploaded
import { useState } from "react";

export function FlierSpace({ imageUrl }) {
  const [failedUrl, setFailedUrl] = useState("");

  const showImage = Boolean(imageUrl && failedUrl !== imageUrl);

  function handleFlierImageError() {
    setFailedUrl(imageUrl);
  }

  return (
    <section className="glass flier-box" aria-label="Meeting flier">
      {showImage ? (
        <img
          src={imageUrl}
          alt="BWL 2027 Meeting Flier"
          className="flier-image"
          onError={handleFlierImageError}
        />
      ) : (
        <div className="flier-placeholder">Meeting flier will appear here</div>
      )}
    </section>
  );
}