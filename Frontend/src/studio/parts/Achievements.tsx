"use client";

import { Area, Group, Rows, Text } from "../fields";
import { Proof } from "../files";
import { Hidden } from "./Hidden";

export function Achievements() {
  return (
    <>
      <Group title="Hackathons and contests" text="“1st place” is set in the accent colour." where="/#achievements">
        <Hidden id="achievements" />
        <Rows at="achievements" quiet add="Add a result" max={30} blank={{ place: "", title: "", date: "", text: "" }} sub={(a) => a.place}>
          {(at) => <><Text at={`${at}.place`} /><Text at={`${at}.title`} /><Text at={`${at}.date`} placeholder="March 2026" /><Area at={`${at}.text`} /><Text at={`${at}.link`} type="url" optional placeholder="https://" /><Proof at={`${at}.file`} /></>}
        </Rows>
      </Group>
      <Group title="Certifications" where="/#certifications">
        <Hidden id="certifications" />
        <Rows at="certifications" quiet add="Add a certificate" max={40} blank={{ title: "", issuer: "", date: "" }} sub={(a) => a.issuer}>
          {(at) => <><Text at={`${at}.title`} /><Text at={`${at}.issuer`} /><Text at={`${at}.date`} placeholder="March 2026" /><Text at={`${at}.link`} type="url" optional placeholder="https://" /><Proof at={`${at}.file`} /></>}
        </Rows>
      </Group>
      <Group title="Leadership" where="/#leadership">
        <Hidden id="leadership" />
        <Rows at="leadership" quiet add="Add a role" max={20} blank={{ role: "", org: "", text: "" }} sub={(a) => a.org}>
          {(at) => <><Text at={`${at}.role`} /><Text at={`${at}.org`} /><Area at={`${at}.text`} /></>}
        </Rows>
      </Group>
    </>
  );
}
