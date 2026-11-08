import React, { useEffect, useId, useState } from "react";
import { handleSwitchValue } from "../../../utils/theme";

const SwitchDark = () => {
  const [isLightTheme, setIsLightTheme] = useState(false);
  const [isTooltipDismissed, setIsTooltipDismissed] = useState(false);
  const tooltipId = useId();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (localStorage.getItem("theme-color") === "light") {
      // handleSwitchValue(true) = dark, handleSwitchValue(false) = light
      handleSwitchValue(false);
      setIsLightTheme(true);
    }

    const dismissTooltip = (event) => {
      if (event.key === "Escape") setIsTooltipDismissed(true);
    };
    document.addEventListener("keydown", dismissTooltip);
    return () => document.removeEventListener("keydown", dismissTooltip);
  }, []);

  const handleToggle = () => {
    const nextIsLight = !isLightTheme;
    // handleSwitchValue expects `isDark`, which is the inverse of the next light state
    handleSwitchValue(!nextIsLight);
    setIsLightTheme(nextIsLight);
  };

  return (
    <label
      className={`theme-switcher-label d-flex  ${isLightTheme ? "active" : ""}`}
      onMouseEnter={() => setIsTooltipDismissed(false)}
    >
      <input
        type="checkbox"
        aria-label="Light theme"
        aria-describedby={tooltipId}
        onFocus={() => setIsTooltipDismissed(false)}
        checked={isLightTheme}
        onChange={handleToggle}
        className="theme-switcher"
      />
      <div className="switch-handle" aria-hidden="true">
        <span className="light-text filter_1">
          <i className="fa-solid fa-sun"></i>
        </span>
        <span className="dark-text">
          <i className="fa fa-moon" aria-hidden="true"></i>
        </span>
      </div>
      <span
        id={tooltipId}
        role="tooltip"
        className="theme-switcher-tooltip"
        hidden={isTooltipDismissed}
      >
        {isLightTheme ? "Switch to dark mode" : "Switch to light mode"}
      </span>
    </label>
  );
};

export default SwitchDark;
