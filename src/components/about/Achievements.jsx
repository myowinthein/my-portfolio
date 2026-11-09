import React from "react";
import { totalExperiences, totalDeliveredProjects } from "../../config";

const achievementsContent = [
  { value: totalExperiences, withPlus: true, label: "years of experience" },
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
