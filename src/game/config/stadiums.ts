import type { StadiumId } from '../../app/core/models/game';

export interface StadiumTheme {
  sky: [string, string];
  /** Far mountains or skyline. */
  hills: string;
  hillTops: string;
  stand: string;
  standTrim: string;
  crowd: string[];
  grass: [string, string];
  boards: string[];
  night: boolean;
  skyline: 'ararat' | 'city' | 'forest' | 'castle' | 'stars' | 'sunset';
}

const FANS = ['#e23b3b', '#2f62d9', '#f59a1b', '#ffffff', '#ffd84a', '#4b2f22', '#f2b586'];

export const STADIUMS: Record<StadiumId, StadiumTheme> = {
  academy: { sky: ['#49b3ff', '#c9efff'], hills: '#7fc48a', hillTops: '#a6dca6', stand: '#e8eef8', standTrim: '#2f62d9', crowd: FANS, grass: ['#4fbf4d', '#45b045'], boards: ['#2f62d9', '#f59a1b', '#e23b3b'], night: false, skyline: 'forest' },
  yerevan: { sky: ['#3f9df2', '#ffe3cf'], hills: '#8fa6cf', hillTops: '#ffffff', stand: '#e9a08d', standTrim: '#a8513f', crowd: FANS, grass: ['#4bb84a', '#41a841'], boards: ['#a8513f', '#f59a1b', '#2f62d9'], night: false, skyline: 'ararat' },
  armenia: { sky: ['#2e8df0', '#bfe6ff'], hills: '#7f9bd0', hillTops: '#ffffff', stand: '#3b4f86', standTrim: '#f59a1b', crowd: ['#d42a2f', '#1f3f9e', '#f59a1b', '#d42a2f', '#1f3f9e', '#f59a1b', '#f2b586'], grass: ['#47b548', '#3da53f'], boards: ['#d42a2f', '#1f3f9e', '#f59a1b'], night: false, skyline: 'ararat' },
  europe: { sky: ['#3a3f9a', '#ff9d7a'], hills: '#4d4a86', hillTops: '#6a63a5', stand: '#333a72', standTrim: '#7fa4ff', crowd: ['#7fa4ff', '#ffffff', '#ffd84a', '#e05c8a', '#4a63c7', '#f2b586'], grass: ['#3da64a', '#349842'], boards: ['#1d2a66', '#7fa4ff', '#ffd84a'], night: true, skyline: 'castle' },
  world: { sky: ['#0b1440', '#2b3f96'], hills: '#19225a', hillTops: '#33408c', stand: '#1b2458', standTrim: '#36d6c3', crowd: ['#36d6c3', '#ff5f8f', '#ffd84a', '#ffffff', '#7c5cff', '#f2b586'], grass: ['#2f9e4a', '#279041'], boards: ['#7c5cff', '#36d6c3', '#ff5f8f'], night: true, skyline: 'city' },
  legend: { sky: ['#5b1f6e', '#ffb35c'], hills: '#7b3c74', hillTops: '#ffd98a', stand: '#5a2d62', standTrim: '#ffd35a', crowd: ['#ffd35a', '#ffffff', '#ff8b5e', '#b06bd6', '#f2b586'], grass: ['#44ad4a', '#3a9e42'], boards: ['#8a5200', '#ffd35a', '#5a2d62'], night: true, skyline: 'sunset' },
};
