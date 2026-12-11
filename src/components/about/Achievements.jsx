import React from "react";
import { careerSince, totalExperiences, totalDeliveredProjects } from "../../config";
import { experienceContent } from "./Experience";

const achievementsContent = [
  { value: totalExperiences, withPlus: true, label: "years of experience" },
  { value: careerSince, withPlus: false, label: "career start" },
  { value: experienceContent.filter((entry) => !entry.isIndependent).length, withPlus: false, label: "companies" },
  { value: totalDeliveredProjects, withPlus: false, label: "selected projects" },
];

const Achievements = () => {
  return (
    <dl className="profile-stats">
      {achievementsContent.map((stat) => (
        <div className="box-stats" key={stat.label}>
          <dt className="open-sans-font">{stat.label}</dt>
          <dd className="stat-number poppins-font">
            {stat.value}
            {stat.withPlus && <span>+</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
};

export default Achievements;
