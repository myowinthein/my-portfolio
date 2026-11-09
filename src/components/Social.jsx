import React from "react";
import { socialLinks } from "../config";

const Social = () => {
  return (
    <ul className="social list-unstyled pt-1 mb-5">
      {socialLinks.map((val) => (
        <li key={val.link}>
          <a aria-label={val.label} href={val.link} target="_blank" rel="noopener noreferrer">
            <i className={val.iconName} aria-hidden="true"></i>
          </a>
        </li>
      ))}
    </ul>
  );
};

export default Social;
