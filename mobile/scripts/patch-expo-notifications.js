const fs = require('fs');
const path = require('path');

const delegatesDir = path.join(
  __dirname,
  '..',
  'node_modules',
  'expo-notifications',
  'android',
  'src',
  'main',
  'java',
  'expo',
  'modules',
  'notifications',
  'service',
  'delegates'
);

// 1. Patch ExpoPresentationDelegate.kt to use runBlocking(Dispatchers.IO)
const presentationPath = path.join(delegatesDir, 'ExpoPresentationDelegate.kt');
if (fs.existsSync(presentationPath)) {
  let content = fs.readFileSync(presentationPath, 'utf8');
  const orig = `    CoroutineScope(Dispatchers.IO).launch {
      presentNotificationInternal(notification, behavior)
    }`;
  const patched = `    runBlocking(Dispatchers.IO) {
      presentNotificationInternal(notification, behavior)
    }`;

  if (content.includes(patched)) {
    console.log('ExpoPresentationDelegate.kt already patched.');
  } else if (content.includes(orig)) {
    content = content.replace(orig, patched);
    fs.writeFileSync(presentationPath, content, 'utf8');
    console.log('Patched ExpoPresentationDelegate.kt.');
  } else {
    console.warn('Expected block not found in ExpoPresentationDelegate.kt');
  }
}

// 2. Patch ExpoSchedulingDelegate.kt to present directly when app is in background/closed
//    instead of hopping through 2 async sendBroadcast() calls that Android 12+ can drop.
const schedulingPath = path.join(delegatesDir, 'ExpoSchedulingDelegate.kt');
if (fs.existsSync(schedulingPath)) {
  let content = fs.readFileSync(schedulingPath, 'utf8');
  const orig = `      val notificationRequest: NotificationRequest = store.getNotificationRequest(identifier)!!
      NotificationsService.receive(context, Notification(notificationRequest))
      NotificationsService.schedule(context, notificationRequest)`;
  const patched = `      val notificationRequest: NotificationRequest = store.getNotificationRequest(identifier)!!
      val notification = Notification(notificationRequest)
      val am = context.getSystemService(Context.ACTIVITY_SERVICE) as android.app.ActivityManager
      val inForeground = am.runningAppProcesses?.any {
        it.processName == context.packageName &&
          it.importance == android.app.ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
      } == true
      val hasContent = !(notificationRequest.content.title.isNullOrEmpty() && notificationRequest.content.text.isNullOrEmpty())
      if (!inForeground && hasContent) {
        ExpoPresentationDelegate(context).presentNotification(notification, null)
      } else {
        NotificationsService.receive(context, notification)
      }
      NotificationsService.schedule(context, notificationRequest)`;

  if (content.includes('ExpoPresentationDelegate(context).presentNotification')) {
    console.log('ExpoSchedulingDelegate.kt already patched.');
  } else if (content.includes(orig)) {
    content = content.replace(orig, patched);
    fs.writeFileSync(schedulingPath, content, 'utf8');
    console.log('Patched ExpoSchedulingDelegate.kt.');
  } else {
    console.warn('Expected block not found in ExpoSchedulingDelegate.kt');
  }
}
