import React, { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import Sidebar         from './Sidebar';
import NotificationBar from '../notifications/NotificationBar';
import { getNotificationSocket } from '../../services/socket';
import { pushNotification }      from '../../store/slices/notificationSlice';
import { fetchNotifications }    from '../../store/slices/notificationSlice';

export default function Layout() {
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(fetchNotifications());
    const sock = getNotificationSocket();
    sock.connect();
    sock.on('notification', (n) => dispatch(pushNotification(n)));
    return () => { sock.off('notification'); sock.disconnect(); };
  }, [dispatch]);

  return (
    <div className="flex h-screen bg-gray-950 overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <NotificationBar />
        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
