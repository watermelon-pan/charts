import BrowserOnly from '@docusaurus/BrowserOnly';

export default function Version() {
  return (
    <BrowserOnly>
      {() => {
        return <span>Version: {window.md.VERSION}</span>;
      }}
    </BrowserOnly>
  );
}
