"use client";

import { Area, Group, Lines, Rows, Text } from "../fields";
import { Picture } from "../files";
import { Hidden } from "./Hidden";

export function Profile() {
  return (
    <>
      <Group title="Opening" text="The first screen of the home page." where="/#home">
        <Text at="profile.headline" />
        <Text at="profile.accent" />
        <Area at="profile.intro" />
        <Lines at="profile.roles" rows={3} />
        <Picture at="profile.photo.src" />
        <Text at="profile.photo.alt" />
      </Group>
      <Group title="About" where="/#about">
        <Text at="profile.aboutTitle" />
        <Area at="profile.aboutLead" rows={2} />
        <Lines at="profile.about" paragraphs rows={8} />
      </Group>
      <Group title="Personal details">
        <Text at="profile.name" />
        <Text at="profile.fullName" />
        <Text at="profile.location" />
      </Group>
      <Group title="In search results and shared links">
        <Area at="profile.description" />
        <Picture at="profile.share.src" />
        <Text at="profile.share.alt" />
      </Group>
      <Group title="Contact and links" text="Public. Shown at the end of the home page and at the foot of every page." where="/#contact">
        <Text at="profile.email" type="email" />
        <Text at="profile.github" type="url" />
        <Text at="profile.linkedin" type="url" />
        <Text at="profile.leetcode" type="url" />
      </Group>
      <Group title="Education" where="/#education">
        <Hidden id="education" />
        <Rows at="education" quiet add="Add a school" max={10} blank={{ when: "", school: "", degree: "", extra: "" }} sub={(e) => e.when}>
          {(at) => <><Text at={`${at}.school`} /><Text at={`${at}.degree`} /><Text at={`${at}.when`} placeholder="2024 to 2028" /><Text at={`${at}.extra`} placeholder="CGPA 9.1" /></>}
        </Rows>
      </Group>
      <Group title="Experience" text="Jobs and internships." where="/#experience">
        <Hidden id="experience" />
        <Rows at="experience" quiet add="Add a job or internship" max={20} blank={{ role: "", org: "", when: "", text: "" }} sub={(e) => e.org}>
          {(at) => <><Text at={`${at}.role`} /><Text at={`${at}.org`} /><Text at={`${at}.when`} placeholder="June to August 2026" /><Area at={`${at}.text`} /></>}
        </Rows>
      </Group>
    </>
  );
}
