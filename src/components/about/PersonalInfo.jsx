import React from "react";
import { address, timezone, focus, workPreference, languages } from "../../config";

const personalInfoContent = [
  { meta: "Location", metaInfo: `${address} (${timezone})` },
  { meta: "Languages", metaInfo: languages },
  { meta: "Focus", metaInfo: focus },
  { meta: "Work mode", metaInfo: workPreference },
];

const PersonalInfo = () => {
  return (
    <dl className="about-list open-sans-font">
      {personalInfoContent.map((val) => (
        <div key={val.meta}>
          <dt className="title">{val.meta}</dt>
          <dd className="value">{val.metaInfo}</dd>
        </div>
      ))}
    </dl>
  );
};

export default PersonalInfo;
