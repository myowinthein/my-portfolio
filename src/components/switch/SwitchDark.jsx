import React, { useEffect, useState } from "react";
import { getThemeController, handleSwitchValue } from "../../../utils/theme";

const SwitchDark = () => {
  const [isLightTheme, setIsLightTheme] = useState(false);

  useEffect(() => {
    const syncTheme = () => setIsLightTheme(document.body.classList.contains("light"));
    window.addEventListener("theme-change", syncTheme);
    getThemeController();
    syncTheme();
    return () => window.removeEventListener("theme-change", syncTheme);
  }, []);

  const handleToggle = () => {
    const nextIsLight = !isLightTheme;
    // handleSwitchValue expects `isDark`, which is the inverse of the next light state
    handleSwitchValue(!nextIsLight);
    setIsLightTheme(nextIsLight);
  };

  return (
    <label className={`theme-switcher-label d-flex  ${isLightTheme ? "active" : ""}`}>
      <input
        type="checkbox"
        aria-label="Light theme"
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
    </label>
  );
};

export default SwitchDark;
