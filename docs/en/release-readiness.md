# Release readiness

[English guide](app-guide.md) · [日本語](../ja/release-readiness.md) · [Project overview](../../README.md)

## Web and PWA beta

The Japanese and English versions offer three modes. They cover bicycles, registered electric kick scooters that qualify as specified small motorized bicycles under Japanese law, and qualifying powered wheelchairs. While safely stopped, users can preview recordings, save them, export smaller files on supported devices and review potential detections in camera footage or local videos. The lessons and sample clips work without a camera. Avoid looking at the screen while riding. Check signals, signs and intersections yourself. A detection cannot determine which signal applies or whether you may proceed. [NPA cycling rules](https://www.npa.go.jp/bureau/traffic/bicycle/portal/rule.html)

Camera use requires HTTPS and permission from the user. The browser processes footage on the device. The first model download requires a network connection. Installing the web app alone does not guarantee offline detection. Recording formats, video export, speech and the phone’s torch depend on the browser and device. For native apps that embed a web view, test camera permission, recording, transferring video files and torch controls separately on physical devices. [WebKit recording support](https://webkit.org/blog/11353/mediarecorder-api/) · [Android WebView permission requests](https://developer.android.com/reference/android/webkit/PermissionRequest)

## Acceptance tests on physical devices

These are proposed release criteria. Choose the oldest supported iPhone SE generation and Android version after testing the intended native builds on real devices.

| Area | Acceptance criteria |
| --- | --- |
| Saving and playback | On the oldest target and current versions of each OS, record both a 30-second clip and a full two-minute clip. Play the preview in the app and the saved file on the device. Users can still save the original after exporting a smaller copy. The interface indicates when compression is unavailable. |
| Permissions and interruptions | Recover from camera permission denial, screen lock, backgrounding and insufficient storage. Release the camera and switch off the torch when the session stops or is interrupted. Keep lessons and samples accessible when the torch is unsupported or the model download fails. |
| Detection and guidance | Use fixed clips covering day, night, backlighting, multiple signals, vehicles turning left, pedestrians crossing or traveling in groups, oncoming bicycles and hard-to-read signs. Record misses, false positives and inconclusive results by scenario. No sample may instruct the user to start moving or proceed based solely on a detection. |
| Controls and speech | After switching languages, text and speech use the same language. Guidance remains understandable without audio. Users can record, stop, play and save with VoiceOver or TalkBack. Have people listen to the Japanese traffic terms and the English guidance. |
| Battery and heat | Fix screen brightness on the oldest target devices for both platforms. Repeat two-minute recordings for a total of 20 minutes per run. Perform three runs with the torch off and three with it on. Log battery drain, temperature warnings and interrupted recordings. Support only configurations that complete the test without thermal warnings or recording interruptions. |

## App Store and Google Play

Before submission, test on physical devices, explain why camera access is needed, implement platform saving and sharing, support deletion of footage, check accessibility and prepare signed iOS and Android builds. Show reviewers how on-device recording, playback, saving and lessons meet Apple’s minimum functionality guideline in section 4.2.

As of December 17, 2026, Apple requires Xcode 26 or later and the iOS 26 SDK or later for iOS submissions. New general-purpose Android phone apps submitted to Google Play must target API level 36 or above. Set minimum supported OS versions separately from the build SDK and target API. Google Play personal developer accounts created after November 13, 2023 must complete a closed test with at least 12 testers continuously opted in for 14 days before requesting production access. Check the current requirements again before submission.

[Apple submission requirements](https://developer.apple.com/support/upcoming-requirements/) · [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) · [Google Play target API levels](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en) · [Google Play testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)

Publish the privacy policy in the app and on both stores. Explain retention and deletion, local video processing, network requests to fetch the model, and what happens when users share recordings. Inspect release-build network traffic and third-party SDKs before completing the disclosures for [Apple App Privacy](https://developer.apple.com/app-store/app-privacy-details/) and [Google Play Data safety](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en).

## Existing products and rights

[CycleCam](https://www.cyclecam.app/) and [dashcam.bike](https://dashcam.bike/) provide bicycle video recording and playback. The [Tokyo Metropolitan Police Department](https://www.keishicho.metro.tokyo.lg.jp/kotsu/jikoboshi/bicycle/rule.html) and the [Japan Automobile Federation](https://jaf.or.jp/common/safety-drive/bicycle-safety/bicycle-rules) publish learning materials on traffic rules. Bicycle Rule Coach combines three travel modes, Japanese and English guidance, and a way to compare footage with the rules for signals and signs while stopped. The project code uses the [MIT license](../../LICENSE).

Keep the copyright notice and terms inherited from [Signal Review](https://github.com/suzukings/signal-review/blob/main/LICENSE). The code for [TensorFlow.js](https://github.com/tensorflow/tfjs/blob/master/LICENSE) and [COCO-SSD](https://github.com/tensorflow/tfjs-models/blob/master/coco-ssd/package.json) uses Apache 2.0. Check the rights and attribution requirements for model weights, sample video, logos and icons separately before bundling or redistributing them. The [J-PlatPat trademark search](https://www.j-platpat.inpit.go.jp/t0100) for identical names and similar pronunciations remains incomplete. This limited product comparison cannot establish whether third-party trademark, patent or other rights apply.
