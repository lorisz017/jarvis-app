import React, {useEffect, useState} from 'react';
import {View, Text} from 'react-native';
import * as Battery from 'expo-battery';
import {styles, COLORS} from '../styles/mainStyles';
import {scegli, useLingua} from '../utils/lingua';
import {useMisure} from '../utils/misure';

export default function SystemStatus() {
    useLingua();
    const misure = useMisure();
    const [level, setLevel] = useState(null);
    const [isCharging, setIsCharging] = useState(false);

    useEffect(() => {
        let cancelled = false;

        const read = async () => {
            try {
                const [batteryLevel, batteryState] = await Promise.all([
                    Battery.getBatteryLevelAsync(),
                    Battery.getBatteryStateAsync(),
                ]);
                if (cancelled) return;
                setLevel(Math.round(batteryLevel * 100));
                setIsCharging(batteryState === Battery.BatteryState.CHARGING);
            } catch (error) {
                console.warn('Lettura batteria:', error);
            }
        };

        read();

        // In tempo reale: Android avvisa quando il livello cambia o quando si
        // attacca e stacca il caricatore. La lettura ogni minuto resta come
        // riserva, per i telefoni che gli avvisi li mandano a fatica.
        const iscrizioni = [];
        try {
            iscrizioni.push(Battery.addBatteryLevelListener(({batteryLevel}) => {
                if (!cancelled && batteryLevel >= 0) setLevel(Math.round(batteryLevel * 100));
            }));
            iscrizioni.push(Battery.addBatteryStateListener(({batteryState}) => {
                if (!cancelled) setIsCharging(batteryState === Battery.BatteryState.CHARGING);
            }));
        } catch (error) {
            console.warn('Avvisi batteria:', error);
        }
        const interval = setInterval(read, 60000);

        return () => {
            cancelled = true;
            clearInterval(interval);
            iscrizioni.forEach((iscrizione) => iscrizione?.remove?.());
        };
    }, []);

    if (level === null) return null;

    const color = isCharging ? COLORS.GREEN : level <= 20 ? COLORS.RED : level <= 50 ? COLORS.AMBER : COLORS.CYAN;

    return (
        <View style={[styles.systemStatusRow, {maxWidth: misure.colonna}]}>
            <Text style={styles.systemStatusLabel}>{scegli('ALIMENTAZIONE', 'POWER')}</Text>

            <View style={styles.systemStatusBarTrack}>
                <View style={[styles.systemStatusBarFill, {width: `${level}%`, backgroundColor: color}]}/>
            </View>

            <Text style={[styles.systemStatusValue, {color}]}>
                {level}%{isCharging ? ' ⚡' : ''}
            </Text>
        </View>
    );
}
