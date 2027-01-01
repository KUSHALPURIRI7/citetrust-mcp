/** Original questions written for this project. Not copied from SIG, CAIQ or any other questionnaire. */
export const TEMPLATE_CATEGORIES = [
    {
        id: "company_overview",
        name: "Company and security program overview",
        questions: [
            "Describe your organisation and the service you provide to customers.",
            "Who is accountable for information security, and how is that responsibility assigned?",
            "Do you hold any security certifications or independent audit reports, such as SOC 2 or ISO 27001?",
            "Are information security policies documented, approved by management and reviewed at least annually?",
            "How do you make sure employees and contractors understand their security responsibilities?",
        ],
    },
    {
        id: "access_control",
        name: "Access control and authentication",
        questions: [
            "Is multi-factor authentication enforced for administrative access to systems that store customer data?",
            "How is access to production systems requested, approved and recorded?",
            "How quickly is access removed when an employee or contractor leaves or changes role?",
            "How often do you review user access rights, and who performs the review?",
            "Do you support single sign-on for your customers, and which identity protocols are supported?",
            "Are shared or generic accounts prohibited or tightly controlled?",
        ],
    },
    {
        id: "encryption",
        name: "Encryption and key management",
        questions: [
            "Is customer data encrypted in transit? List the protocols and minimum versions supported.",
            "Is customer data encrypted at rest, including backups?",
            "Where are encryption keys stored, and who can access them?",
            "How often are encryption keys rotated?",
            "Can customers provide or manage their own encryption keys?",
        ],
    },
    {
        id: "network_infrastructure",
        name: "Network and infrastructure security",
        questions: [
            "Which cloud or hosting providers do you use, and in which regions is customer data stored?",
            "How are production networks segmented from other environments?",
            "What firewall or security group rules protect internet-facing services?",
            "Do you use a web application firewall or DDoS protection?",
            "Are development, test and production environments separated?",
        ],
    },
    {
        id: "vulnerability_management",
        name: "Vulnerability and patch management",
        questions: [
            "How often do you scan systems and dependencies for vulnerabilities?",
            "What are your target timelines for fixing critical, high and medium vulnerabilities?",
            "Do you commission independent penetration tests? How often, and can customers receive a summary?",
            "How do you track and apply security patches to operating systems and third-party libraries?",
        ],
    },
    {
        id: "logging_monitoring",
        name: "Logging and monitoring",
        questions: [
            "Which security events are logged, such as logins, privilege changes and administrative actions?",
            "How long are logs retained, and how are they protected against modification or deletion?",
            "Are clocks synchronised across systems?",
            "How are security alerts reviewed, and who is responsible for responding?",
        ],
    },
    {
        id: "incident_response",
        name: "Incident response and breach notification",
        questions: [
            "Do you have a documented incident response plan, and when was it last tested?",
            "How do customers report a suspected security issue to you?",
            "Within what time frame do you notify affected customers of a confirmed breach involving their data?",
            "Have you experienced a security breach in the last 24 months? If so, describe it at a high level.",
            "How are lessons learned from incidents recorded and acted on?",
        ],
    },
    {
        id: "business_continuity",
        name: "Business continuity, backups and disaster recovery",
        questions: [
            "How often are backups of customer data taken, and where are they stored?",
            "When did you last test restoring from backup, and what was the result?",
            "What are your recovery time objective (RTO) and recovery point objective (RPO)?",
            "Do you have a documented disaster recovery or business continuity plan, and how often is it tested?",
        ],
    },
    {
        id: "vendor_management",
        name: "Vendor and third-party management",
        questions: [
            "Do you use subprocessors or third parties that can access customer data? Can you provide a list?",
            "How do you assess the security of vendors before onboarding them?",
            "How often do you re-review critical vendors?",
            "How will you notify customers before adding or changing a subprocessor?",
        ],
    },
    {
        id: "hr_security",
        name: "Human resources security",
        questions: [
            "Are background checks performed on employees and contractors before they are given access to customer data?",
            "Do employees sign confidentiality or non-disclosure agreements?",
            "How often do staff complete security awareness training, and does it include phishing?",
            "What happens to company devices and access when someone leaves?",
        ],
    },
    {
        id: "data_protection_privacy",
        name: "Data protection and privacy (including DPDP)",
        questions: [
            "What categories of personal data do you process on behalf of customers, and for which purposes?",
            "How long do you retain customer data, and how is it deleted when the contract ends?",
            "How do you help customers respond to requests from individuals to access, correct or erase their personal data?",
            "In which countries is personal data stored or processed, and is any data transferred outside India?",
            "How do you handle consent, including withdrawal of consent, where you act as a Data Fiduciary under India's DPDP Act?",
            "Who is your grievance officer or privacy contact, and how quickly are grievances answered?",
            "How do you protect personal data of children, including obtaining verifiable parental consent where required?",
            "Is customer data logically separated between customers in shared systems?",
        ],
    },
    {
        id: "application_security",
        name: "Application security and secure development",
        questions: [
            "Do you follow a secure software development lifecycle? Describe it.",
            "Are code changes reviewed by someone other than the author before release?",
            "Do you use automated security testing, such as static analysis or dependency scanning, in your build pipeline?",
            "How are secrets such as API keys and passwords stored and rotated?",
            "How do you provide a security fix or workaround to customers when a vulnerability is found in your product?",
        ],
    },
    {
        id: "physical_security",
        name: "Physical and endpoint security",
        questions: [
            "Are employee laptops protected with full-disk encryption and automatic screen lock?",
            "Is endpoint protection or anti-malware software installed and kept up to date?",
            "If you operate offices, how is physical access to them controlled?",
            "How do you rely on your cloud provider's physical security controls, and do you review their audit reports?",
        ],
    },
];
export function listTemplateCategories() {
    return TEMPLATE_CATEGORIES.map((c) => ({ id: c.id, name: c.name, questionCount: c.questions.length }));
}
export function getTemplates(category) {
    const note = "Original questions written for this project, in the style of common vendor security questionnaires. Not official SIG or CAIQ content and not affiliated with Shared Assessments or the Cloud Security Alliance.";
    if (!category || category === "all") {
        return { categories: TEMPLATE_CATEGORIES, totalQuestions: TEMPLATE_CATEGORIES.reduce((s, c) => s + c.questions.length, 0), note };
    }
    const k = category.trim().toLowerCase().replace(/[\s-]+/g, "_");
    const found = TEMPLATE_CATEGORIES.find((c) => c.id === k || c.name.toLowerCase() === category.trim().toLowerCase());
    if (!found) {
        throw new Error(`Unknown category "${category}". Available: ${TEMPLATE_CATEGORIES.map((c) => c.id).join(", ")}, all.`);
    }
    return { categories: [found], totalQuestions: found.questions.length, note };
}
