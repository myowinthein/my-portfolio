import React, { useId } from "react";
import Image from "next/image";
import useExpandableList from "../../hooks/useExpandableList";

const CORE_COUNT = 4;

const Skills = ({skillSets}) => {
  const { visible: visibleSets, showAll, toggle: toggleSkills } = useExpandableList(skillSets, CORE_COUNT);
  const id = useId();

  return (
    <div className="col-12 technical-skills" data-aos="fade-up">
      <p id={`${id}-expertise`} className="skill-expertise open-sans-font">
        <span className="skill-expertise__marker" aria-hidden="true"></span>
        Primary expertise
      </p>
      <div id={id} className="skills-flat">
        {visibleSets.map((skillSet) => (
          <div className={`skill-group${skillSet.compact ? " skill-group--compact" : ""}`} key={skillSet.title}>
            <p className="skill-group__label open-sans-font">{skillSet.title}</p>
            <ul className="skill-grid">
              {skillSet.skills.map((skill) => (
                <li
                  className="skill-item"
                  key={skill.name}
                  aria-describedby={skill.core ? `${id}-expertise` : undefined}
                  style={{ "--skill-icon-scale": skill.iconScale || 1 }}
                >
                  <div className={`pLogo skill-logo${skill.core ? " skill-logo--core" : ""}${skill.lightSurface ? " skill-logo--light" : ""}`}>
                    {skill.icon && <Image src={skill.icon} alt="" />}
                  </div>
                  <small className="open-sans-font skill-name">{skill.name}</small>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="exp-toggle-area">
        <button
          type="button"
          className="exp-toggle-btn open-sans-font"
          aria-expanded={showAll}
          aria-controls={id}
          onClick={toggleSkills}
        >
          {showAll ? (
            <><i className="fa fa-chevron-up" aria-hidden="true"></i> Show less</>
          ) : (
            <><i className="fa fa-chevron-down" aria-hidden="true"></i> Show more skills</>
          )}
        </button>
      </div>
    </div>
  );
};

export default Skills;
