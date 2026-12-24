import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import KnowledgeAssistant from '../../components/KnowledgeAssistant';

export default function Root({ children }) {
  const { siteConfig } = useDocusaurusContext();
  const knowledgeQueryApiUrl = siteConfig.customFields.knowledgeQueryApiUrl;
  return (
    <>
      {children}
      {knowledgeQueryApiUrl && <KnowledgeAssistant queryApiUrl={knowledgeQueryApiUrl} />}
    </>
  );
}
