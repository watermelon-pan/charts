import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import TabItem from '@theme/TabItem';
import Tabs from '@theme/Tabs';
import React, { useEffect, useState } from 'react';

import { EVENT_THEME_CHANGE } from '../theme/ColorModeToggle';
import styles from './showcase.module.css';


const tabs = [{
  title: 'Dashboard',
  url: 'https://codepen.io/bndynet/embed/poBwbNY?default-tab=result&theme-id=${theme}',
}, {
  title: 'React',
  url: 'https://codepen.io/bndynet/embed/QWRWQEW?default-tab=result&theme-id=${theme}',
}, {
  title: 'Angular',
  url: '',
}, {
  title: 'Vue',
  url: '',
}
];

function getTabs(theme) {
  return tabs.map(item => {
    const newItem = { ...item };
    newItem.url = newItem.url.replace('${theme}', theme);
    return newItem;
  }).filter(item => item.url);
}

export default function Showcase() {
  const { siteConfig } = useDocusaurusContext();
  const [items, setItems] = useState(null);

  useEffect(() => {
    setItems(getTabs(window.getCurrentTheme()));

    function onThemeChange(_event) {
      setItems(getTabs(window.getCurrentTheme()));
    }

    window.addEventListener(EVENT_THEME_CHANGE, onThemeChange);

    return () => {
      window.removeEventListener(EVENT_THEME_CHANGE, onThemeChange);
    };
  }, []);
  return (
    <Layout
      title={`${siteConfig.title}`}
      description={`${siteConfig.tagline}`}
      className={styles.tabs}
      noFooter
    >
      {items && items.length > 0 ?
        <Tabs className={styles.tabs}>
          {items.map((item, idx) => (
            <TabItem key={idx} value={item.title} label={item.title} default={idx === 0}>
              {item.url ? <iframe style={{ width: '100%', height: 'calc(100vh - 129px)' }} scrolling="no" title="Hello World" src={item.url} frameBorder="no" loading="lazy" allowtransparency="true" allowFullScreen>
              </iframe> : <div className='text-center place-content-center text-8xl' style={{ height: 'calc(100vh - 129px)' }}>Coming soon...</div>}
            </TabItem>
          ))}
        </Tabs>
        : ""
      }

    </Layout>
  );
}

