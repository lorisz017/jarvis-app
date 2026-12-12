import React, {useEffect, useState} from 'react';
import {View, Text} from 'react-native';
import {styles} from '../styles/mainStyles';
import {useMisure} from '../utils/misure';
import {useLingua, localeData} from '../utils/lingua';

export default function Header() {
    const misure = useMisure();
    useLingua();
    const [now, setNow] = useState(new Date());

    useEffect(() => {
        const interval = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(interval);
    }, []);

    const timeText = now.toLocaleTimeString(localeData());
    const dateText = now.toLocaleDateString(localeData(), {weekday: 'short', day: '2-digit', month: 'short'});

    return (
        <View style={[styles.header, {maxWidth: misure.colonna}]}>
            <View style={styles.headerTitleBlock}>
                <Text style={styles.headerTitle}>J.A.R.V.I.S.</Text>
                <Text style={styles.headerSubtitle}>Just A Rather Very Intelligent System</Text>
            </View>
            <View style={styles.headerClockBlock}>
                <Text style={styles.headerClockText}>{timeText}</Text>
                <Text style={styles.headerDateText}>{dateText}</Text>
            </View>
        </View>
    );
}
