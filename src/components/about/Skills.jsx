import React, { useId } from "react";
import Image from "next/image";
import useExpandableList from "../../hooks/useExpandableList";

const CORE_COUNT = 4;

const Skills = ({skillSets}) => {
  const { visible: visibleSets, showAll, toggle: toggleSkills } = useExpandableList(skillSets, CORE_COUNT);
  const id = useId();

  return (
    <div className="col-12 technical-skills" data-aos="fade-up">
      <div id={id} className="skills-flat">
        {visibleSets.map((skillSet) => (
          <div className={`skill-group${skillSet.compact ? " skill-group--compact" : ""}`} key={skillSet.title}>
            <p className="skill-group__label open-sans-font">{skillSet.title}</p>
            <ul className="skill-grid">
              {skillSet.skills.map((skill) => (
                <li
                  className="skill-item"
                  key={skill.name}
                  style={{ "--skill-icon-scale": skill.iconScale || 1 }}
                >
                  <div className={`pLogo skill-logo${skill.lightSurface ? " skill-logo--light-surface" : ""}`}>
                    {skill.core && (
                      <span className="skill-crown-badge" role="img" aria-label="Primary expertise" title="Primary expertise">
                        <i className="fa-solid fa-crown" aria-hidden="true"></i>
                      </span>
                    )}
                    {skill.icon && (
                      <Image src={skill.icon} alt="" className={skill.softEdge ? "skill-logo__edge" : undefined} />
                    )}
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
