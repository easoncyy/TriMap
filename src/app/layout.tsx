import {Soundtrack} from '@/components/visual/Soundtrack';
import {course} from '@/lib/course';
import type {Metadata,Viewport} from 'next';
import './globals.css';
import './optical.css';
import './typography.css';
import './gateway.css';
export const viewport:Viewport={width:'device-width',initialScale:1,viewportFit:'cover'};
export const metadata:Metadata={icons:{icon:'/visual/prism.svg'},title:course.title,description:course.subtitle+' · '+course.question};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="zh-CN"><head><link rel="stylesheet" href="/optical/type/faces.css"/><link rel="stylesheet" href="/optical/type/role-faces.css"/><link rel="stylesheet" href="/optical/type/ibm-plex-sc/faces.css"/></head><body><Soundtrack>{children}</Soundtrack></body></html>;}
