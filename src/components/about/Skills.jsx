import React, { useId } from "react";
import Image from "next/image";
import useExpandableList from "../../hooks/useExpandableList";

const CORE_COUNT = 4;

const Skills = ({skillSets}) => {
  const { visible: visibleSets, showAll, toggle: toggleSkills } = useExpandableList(skillSets, CORE_COUNT);
  const id = useId();

  return (
    <div className="col-12" data-aos="fade-up">
      <div id={id} className="skills-flat">
        {visibleSets.map((skillSet) => (
          <div className="skill-group" key={skillSet.title}>
            <p className="skill-group__label open-sans-font">{skillSet.title}</p>
            <div className="row justify-content-start">
              {skillSet.skills.map((skill) => (
                <div className="col-4 col-md-2 mb-2 mb-sm-3" key={skill.name}>
                  <div className="pLogo p25 position-relative">
                    {skill.core && (
                      <span className="position-absolute skill-crown-badge" role="img" aria-label="Core skill" title="Core skill">
                        <i className="fa-solid fa-crown" aria-hidden="true" />
                      </span>
                    )}
                    {skill.icon && <Image src={skill.icon} alt="" />}
                  </div>
                  <small className="open-sans-font d-block text-center mt-2">{skill.name}</small>
                </div>
              ))}
            </div>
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
            <><i className="fa fa-chevron-up" aria-hidden="true"></i> Show fewer skills</>
          ) : (
            <><i className="fa fa-chevron-down" aria-hidden="true"></i> Show more skills</>
          )}
        </button>
      </div>
    </div>
  );
};

export default Skills;
