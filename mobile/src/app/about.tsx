import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ScrollView, Text } from 'react-native';

import { Button, Card } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { cacheSize, clearCache } from '@/lib/cache';
import { ARCHIVE_URL, MIN, REPO_URL } from '@/lib/config';
import { archiveIndex, refreshIndex } from '@/lib/data';
import { dayTime } from '@/lib/format';
import { space, type } from '@/theme';

export default function About() {
  const index = useLoad('about-index', archiveIndex);
  const [size, setSize] = useState(() => cacheSize());
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.l, gap: space.l }}>
      <Card title="Solar Weatherbug">
        <Text style={type.body}>
          Thirty years of the Sun’s X-ray output, measured by NOAA’s GOES weather satellites, with every flare and what it did at Earth.
        </Text>
        <Text style={type.small}>
          {`Version ${Constants.expoConfig?.version ?? ''}. Made by Lone Star Observatories. This is an independent app; it is not affiliated with or endorsed by NOAA, NASA or ESA.`}
        </Text>
        <Button quiet title="Source code" onPress={() => WebBrowser.openBrowserAsync(REPO_URL)} />
        <Button quiet title="Privacy" onPress={() => WebBrowser.openBrowserAsync(`${ARCHIVE_URL}/privacy.html`)} />
      </Card>
      <Card title="Not for safety decisions">
        <Text style={type.body}>
          Readings can be late, missing or revised. For operational use, rely on NOAA’s Space Weather Prediction Center.
        </Text>
        <Button quiet title="Open swpc.noaa.gov" onPress={() => WebBrowser.openBrowserAsync('https://www.swpc.noaa.gov')} />
      </Card>
      <Card title="Where the data comes from">
        <Text style={type.body}>X-ray flux: NOAA NCEI and SWPC, from the GOES X-ray Sensor.</Text>
        <Text style={type.body}>Flare lists: NOAA SWPC. Recent lists are preliminary and can change.</Text>
        <Text style={type.body}>Solar wind, Kp and Dst: NASA OMNI, GFZ Potsdam and WDC Kyoto.</Text>
        <Text style={type.body}>Eruptions: NASA CCMC DONKI, and the SOHO/LASCO CDAW catalog before 2010.</Text>
        <Text style={type.body}>Images: Helioviewer (ESA/NASA), from SDO, SOHO, STEREO, GOES and GONG. On Mac, live pictures come from NOAA SWPC.</Text>
        <Text style={type.body}>Flare positions: Heliophysics Event Knowledgebase. Term summaries: Wikipedia, CC BY-SA.</Text>
        {index.data && <Text style={type.small}>{`Archive updated ${dayTime(index.data.generated * MIN)} UTC.`}</Text>}
      </Card>
      <Card title="Storage">
        <Text style={type.body}>{`Saved for offline use: ${(size / 1e6).toFixed(1)} MB`}</Text>
        <Button
          quiet
          title="Clear saved data"
          onPress={() => {
            clearCache();
            refreshIndex();
            setSize(0);
          }}
        />
      </Card>
    </ScrollView>
  );
}
