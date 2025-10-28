let pc;
let localStream;
let remoteStream;
let recorder;
let chunks = [];
let dataChannel;

async function startCamera() {
  localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  document.getElementById("localVideo").srcObject = localStream;
}

async function createPeerConnection() {
  pc = new RTCPeerConnection();
  remoteStream = new MediaStream();
  document.getElementById("remoteVideo").srcObject = remoteStream;

  pc.ontrack = (event) => {
    event.streams[0].getTracks().forEach(track => remoteStream.addTrack(track));
  };

  localStream.getTracks().forEach(track => pc.addTrack(track, localStream));

  pc.ondatachannel = (event) => {
    dataChannel = event.channel;
    dataChannel.onmessage = (msg) => handleCommand(msg.data);
  };
}

async function createOffer() {
  await createPeerConnection();
  dataChannel = pc.createDataChannel("control");

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  document.getElementById("offer").value = JSON.stringify(offer);
}

async function applyAnswer() {
  const answerText = document.getElementById("answer").value;
  if (!answerText) return;
  const answer = JSON.parse(answerText);
  await pc.setRemoteDescription(answer);
  alert("اتصال برقرار شد ✅");
}

async function acceptOffer() {
  const offerText = document.getElementById("offer").value;
  if (!offerText) return;
  await createPeerConnection();
  const offer = JSON.parse(offerText);
  await pc.setRemoteDescription(offer);
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  document.getElementById("answer").value = JSON.stringify(answer);
}

function handleCommand(cmd) {
  if (cmd === "photo") takePhotoLocal();
  if (cmd === "record-start") startRecording();
  if (cmd === "record-stop") stopRecording();
}

function sendCommand(cmd) {
  if (dataChannel && dataChannel.readyState === "open") {
    dataChannel.send(cmd);
  }
}

function takePhoto() { sendCommand("photo"); }
function startRec() { sendCommand("record-start"); }
function stopRec() { sendCommand("record-stop"); }

function takePhotoLocal() {
  const video = document.getElementById("localVideo");
  const canvas = document.getElementById("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(video, 0, 0);
  const link = document.getElementById("downloadLink");
  link.href = canvas.toDataURL("image/png");
  link.style.display = "block";
}

function startRecording() {
  chunks = [];
  recorder = new MediaRecorder(localStream);
  recorder.ondataavailable = (e) => chunks.push(e.data);
  recorder.onstop = saveRecording;
  recorder.start();
}

function stopRecording() {
  if (recorder) recorder.stop();
}

function saveRecording() {
  const blob = new Blob(chunks, { type: "video/mp4" });
  const link = document.getElementById("downloadLink");
  link.href = URL.createObjectURL(blob);
  link.download = "recorded.mp4";
  link.style.display = "block";
}

document.getElementById("startCamera").onclick = startCamera;
document.getElementById("createOffer").onclick = createOffer;
document.getElementById("applyAnswer").onclick = applyAnswer;
document.getElementById("takePhoto").onclick = takePhoto;
document.getElementById("startRecord").onclick = startRec;
document.getElementById("stopRecord").onclick = stopRec;

if (location.hash) {
  try {
    const offer = JSON.parse(decodeURIComponent(location.hash.substring(1)));
    document.getElementById("offer").value = JSON.stringify(offer);
    acceptOffer();
  } catch (e) {
    console.log("Invalid offer in URL");
  }
}