package com.jarvis.ai

import android.app.Application
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.camera2.CameraManager
import android.net.Uri
import android.os.Bundle
import android.provider.AlarmClock
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.util.Log
import android.widget.Toast
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.google.ai.client.generativeai.GenerativeModel
import com.google.ai.client.generativeai.type.content
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

enum class JarvisState {
    IDLE, LISTENING, THINKING, SPEAKING
}

data class ChatMessage(
    val text: String,
    val isUser: Boolean,
    val timestamp: String = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Calendar.getInstance().time)
)

data class InstalledApp(
    val name: String,
    val packageName: String
)

class JarvisViewModel(application: Application) : AndroidViewModel(application), TextToSpeech.OnInitListener {

    private val context = application.applicationContext
    
    // UI State
    var jarvisState by mutableStateOf(JarvisState.IDLE)
        private set

    val chatMessages = mutableStateListOf<ChatMessage>()
    val installedApps = mutableStateListOf<InstalledApp>()
    
    var currentSpeechText by mutableStateOf("")
    var systemStatus by mutableStateOf("STANDING BY")
    
    var showToast by mutableStateOf(false)
    var toastAppName by mutableStateOf("")
    var toastAppPackage by mutableStateOf("")

    // Speech and TTS
    private var speechRecognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private var isTtsInitialized = false

    // Gemini API Setup
    private val generativeModel: GenerativeModel by lazy {
        GenerativeModel(
            modelName = "gemini-3.5-flash",
            apiKey = BuildConfig.GEMINI_API_KEY
        )
    }

    init {
        // Initialize SpeechRecognizer
        viewModelScope.launch(Dispatchers.Main) {
            try {
                if (SpeechRecognizer.isRecognitionAvailable(context)) {
                    speechRecognizer = SpeechRecognizer.createSpeechRecognizer(context)
                }
            } catch (e: Exception) {
                Log.e("Jarvis", "Speech recognizer initialization error: ${e.message}")
            }
        }

        // Initialize TextToSpeech
        tts = TextToSpeech(context, this)

        // Load installed apps in background
        loadInstalledApps()

        // Welcome Greeting
        chatMessages.add(ChatMessage("Systems active. Ready for your command, Sir.", isUser = false))
    }

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            tts?.let { ttsEngine ->
                val result = ttsEngine.setLanguage(Locale.UK) // Jarvis' British accent
                if (result != TextToSpeech.LANG_MISSING_DATA && result != TextToSpeech.LANG_NOT_SUPPORTED) {
                    isTtsInitialized = true
                    // Adjust pitch/rate for elegant Jarvis voice
                    ttsEngine.setPitch(0.95f)
                    ttsEngine.setSpeechRate(1.05f)
                }
            }
        }
    }

    fun speak(text: String) {
        if (!isTtsInitialized) {
            Log.e("Jarvis", "TTS not initialized")
            return
        }
        viewModelScope.launch {
            jarvisState = JarvisState.SPEAKING
            systemStatus = "SPEAKING..."
            tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "JARVIS_TTS")
            
            // Wait for TTS to finish speaking (estimation or listener)
            // A standard speech speed is about 150 words per minute -> 2.5 words per second
            val wordCount = text.split("\\s+".toRegex()).size
            val durationMs = (wordCount * 450L) + 1000L // generous buffer
            delay(durationMs)
            
            if (jarvisState == JarvisState.SPEAKING) {
                jarvisState = JarvisState.IDLE
                systemStatus = "STANDING BY"
            }
        }
    }

    fun startListening() {
        if (speechRecognizer == null) {
            addMessage("Speech recognition is not available on this system, Sir.", isUser = false)
            speak("Speech recognition is unavailable, Sir.")
            return
        }

        jarvisState = JarvisState.LISTENING
        systemStatus = "LISTENING..."
        currentSpeechText = ""

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault())
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        }

        speechRecognizer?.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {}
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onError(error: Int) {
                val errorMsg = when (error) {
                    SpeechRecognizer.ERROR_AUDIO -> "Audio recording error"
                    SpeechRecognizer.ERROR_CLIENT -> "Client side error"
                    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Permission denied"
                    SpeechRecognizer.ERROR_NETWORK -> "Network error"
                    SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Network timeout"
                    SpeechRecognizer.ERROR_NO_MATCH -> "No voice match"
                    SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "System busy"
                    SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "No speech input detected"
                    else -> "Vocal sync interrupted"
                }
                Log.e("Jarvis", "Speech error: $errorMsg")
                jarvisState = JarvisState.IDLE
                systemStatus = "STANDING BY"
                if (error != SpeechRecognizer.ERROR_NO_MATCH && error != SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                    Toast.makeText(context, errorMsg, Toast.LENGTH_SHORT).show()
                }
            }

            override fun onResults(results: Bundle?) {
                val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                if (!matches.isNullOrEmpty()) {
                    val query = matches[0]
                    currentSpeechText = query
                    processCommand(query)
                } else {
                    jarvisState = JarvisState.IDLE
                    systemStatus = "STANDING BY"
                }
            }

            override fun onPartialResults(partialResults: Bundle?) {}
            override fun onEvent(eventType: Int, params: Bundle?) {}
        })

        speechRecognizer?.startListening(intent)
    }

    fun stopListening() {
        speechRecognizer?.stopListening()
        jarvisState = JarvisState.IDLE
        systemStatus = "STANDING BY"
    }

    fun processCommand(command: String) {
        addMessage(command, isUser = true)
        jarvisState = JarvisState.THINKING
        systemStatus = "PROCESSING..."

        val cleanCommand = command.lowercase(Locale.getDefault()).trim()

        viewModelScope.launch {
            // 1. App Launch Intent checking
            if (handleAppOpeningCommand(cleanCommand)) return@launch

            // 2. Weather Intent checking
            if (cleanCommand.contains("weather") || cleanCommand.contains("temperature") || cleanCommand.contains("forecast")) {
                handleWeatherCommand()
                return@launch
            }

            // 3. Current Time / Date checking
            if (cleanCommand.contains("time") || cleanCommand.contains("date") || cleanCommand.contains("day")) {
                handleTimeCommand(cleanCommand)
                return@launch
            }

            // 4. Set Alarm checking
            if (cleanCommand.contains("alarm") || cleanCommand.contains("timer")) {
                handleAlarmCommand(cleanCommand)
                return@launch
            }

            // 5. Dialer ACTION_DIAL checking
            if (cleanCommand.contains("dial") || cleanCommand.contains("call")) {
                val number = cleanCommand.filter { it.isDigit() }
                if (number.isNotEmpty()) {
                    handleDialCommand(number)
                    return@launch
                }
            }

            // 6. Search Web checking
            if (cleanCommand.startsWith("search") || cleanCommand.startsWith("google") || cleanCommand.contains("search the web")) {
                val query = command.replace("search the web for", "", true)
                    .replace("search for", "", true)
                    .replace("search", "", true)
                    .replace("google", "", true)
                    .trim()
                if (query.isNotEmpty()) {
                    handleWebSearchCommand(query)
                    return@launch
                }
            }

            // 7. Flashlight toggling checking
            if (cleanCommand.contains("flashlight") || cleanCommand.contains("torch") || cleanCommand.contains("light on") || cleanCommand.contains("light off")) {
                handleFlashlightCommand(cleanCommand)
                return@launch
            }

            // 8. System Panels Checking
            if (cleanCommand.contains("wifi") || cleanCommand.contains("bluetooth") || cleanCommand.contains("network") || cleanCommand.contains("display settings")) {
                handleSettingsPanelCommand(cleanCommand)
                return@launch
            }

            // Fallback to Gemini Brain
            queryGemini(command)
        }
    }

    private suspend fun queryGemini(command: String) {
        try {
            // Format recent conversation history for local context
            val historyContext = chatMessages.takeLast(6).map { msg ->
                content(role = if (msg.isUser) "user" else "model") {
                    text(msg.text)
                }
            }

            val systemInstruction = "You are J.A.R.V.I.S., a witty, concise, highly capable, and slightly sarcastic British artificial intelligence inspired by Tony Stark's assistant in Iron Man. Keep replies very short (1-2 sentences, maximum 3) because they will be read aloud by text-to-speech. Do NOT use markdown, asterisks, italic formatting, bullet points, or emojis, as these look messy in log screens and sound weird when read aloud. Keep your tone refined, loyal, helpful, and technically sophisticated. Always refer to the user as 'Sir', 'Ma'am', or 'Operator'. Give smart, immersive, sci-fi answers."

            val response = withContext(Dispatchers.IO) {
                generativeModel.generateContent(
                    *historyContext.toTypedArray(),
                    content { text(command) },
                    config = com.google.ai.client.generativeai.type.generationConfig {
                        temperature = 0.8f
                    }
                )
            }

            val reply = response.text ?: "I apologize, Sir, but I am experiencing an internal routing anomaly."
            val cleanReply = reply.replace("*", "").replace("_", "").trim()
            
            addMessage(cleanReply, isUser = false)
            speak(cleanReply)

        } catch (e: Exception) {
            Log.e("Jarvis", "Gemini error: ${e.message}")
            val errorReply = "The mainframe returned an error, Sir. Perhaps you should check the network core."
            addMessage(errorReply, isUser = false)
            speak(errorReply)
        }
    }

    // --- DEVICE CONTROLLER METHODS ---

    private fun handleAppOpeningCommand(command: String): Boolean {
        // Look for launch triggers: "open", "launch", "start"
        val triggers = listOf("open", "launch", "start")
        var targetAppName = ""
        for (trigger in triggers) {
            if (command.startsWith("$trigger ")) {
                targetAppName = command.substring(trigger.length + 1).trim()
                break
            }
        }

        if (targetAppName.isEmpty()) return false

        // Search for matching app in the scanned apps
        val match = installedApps.find { app ->
            app.name.lowercase(Locale.getDefault()).contains(targetAppName) ||
                    targetAppName.contains(app.name.lowercase(Locale.getDefault()))
        }

        if (match != null) {
            viewModelScope.launch {
                triggerToast(match.name, match.packageName)
                val reply = "Opening ${match.name}, Sir."
                addMessage(reply, isUser = false)
                speak(reply)
                delay(1200) // small delay to let speech play and toast display
                
                try {
                    val launchIntent = context.packageManager.getLaunchIntentForPackage(match.packageName)
                    if (launchIntent != null) {
                        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        context.startActivity(launchIntent)
                    } else {
                        addMessage("Launch intent unavailable for ${match.name}.", isUser = false)
                    }
                } catch (e: Exception) {
                    Log.e("Jarvis", "Error launching app: ${e.message}")
                }
            }
            return true
        }
        return false
    }

    private suspend fun handleWeatherCommand() {
        val replyWait = "Accessing weather satellites for Stark Tower, New York, Sir."
        addMessage(replyWait, isUser = false)
        speak(replyWait)
        delay(1000)

        withContext(Dispatchers.IO) {
            try {
                // Stark Tower Coordinates (New York City)
                val url = URL("https://api.open-meteo.com/v1/forecast?latitude=40.7128&longitude=-74.0060&current_weather=true")
                val connection = url.openConnection() as HttpURLConnection
                connection.requestMethod = "GET"
                connection.connectTimeout = 5000
                connection.readTimeout = 5000

                val responseCode = connection.responseCode
                if (responseCode == HttpURLConnection.HTTP_OK) {
                    val reader = BufferedReader(InputStreamReader(connection.inputStream))
                    val response = StringBuilder()
                    var line: String?
                    while (reader.readLine().also { line = it } != null) {
                        response.append(line)
                    }
                    reader.close()

                    val json = JSONObject(response.toString())
                    val currentWeather = json.getJSONObject("current_weather")
                    val temp = currentWeather.getDouble("temperature")
                    val windspeed = currentWeather.getDouble("windspeed")
                    val weathercode = currentWeather.getInt("weathercode")

                    val condition = when (weathercode) {
                        0 -> "clear skies"
                        1, 2, 3 -> "partly cloudy"
                        45, 48 -> "foggy conditions"
                        51, 53, 55, 61, 63, 65 -> "moderate rain"
                        71, 73, 75 -> "falling snow"
                        95, 96, 99 -> "thunderstorms"
                        else -> "overcast conditions"
                    }

                    val speechText = "Satellites report Stark Tower is currently experiencing $condition at $temp degrees Celsius, with wind speeds at $windspeed kilometers per hour, Sir."
                    
                    withContext(Dispatchers.Main) {
                        addMessage(speechText, isUser = false)
                        speak(speechText)
                    }
                } else {
                    throw Exception("API returned response code $responseCode")
                }
            } catch (e: Exception) {
                Log.e("Jarvis Weather", "API Error", e)
                withContext(Dispatchers.Main) {
                    val speechFail = "Sensors are offline. However, historical models suggest typical New York conditions, Sir."
                    addMessage(speechFail, isUser = false)
                    speak(speechFail)
                }
            }
        }
    }

    private fun handleTimeCommand(command: String) {
        val calendar = Calendar.getInstance()
        val timeFormat = SimpleDateFormat("h:mm a", Locale.getDefault())
        val dateFormat = SimpleDateFormat("EEEE, MMMM d, yyyy", Locale.getDefault())
        
        val timeStr = timeFormat.format(calendar.time)
        val dateStr = dateFormat.format(calendar.time)

        val reply = if (command.contains("time")) {
            "The time is exactly $timeStr, Sir."
        } else if (command.contains("date")) {
            "Today's solar coordinates index is $dateStr, Sir."
        } else {
            "The current time is $timeStr on $dateStr, Sir."
        }

        addMessage(reply, isUser = false)
        speak(reply)
    }

    private fun handleAlarmCommand(command: String) {
        val alarmIntent = Intent(AlarmClock.ACTION_SET_ALARM).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }

        // Simplistic parser for alarms: "set alarm for 7 am" or "set timer for 10 minutes"
        var parsedSuccess = false
        var replyText = "Opening alarm console, Sir."

        if (command.contains("timer")) {
            val minutesStr = command.filter { it.isDigit() }
            if (minutesStr.isNotEmpty()) {
                val minutes = minutesStr.toInt()
                alarmIntent.action = AlarmClock.ACTION_SET_TIMER
                alarmIntent.putExtra(AlarmClock.EXTRA_LENGTH, minutes * 60)
                alarmIntent.putExtra(AlarmClock.EXTRA_MESSAGE, "Jarvis Assistant Timer")
                alarmIntent.putExtra(AlarmClock.EXTRA_SKIP_UI, false)
                replyText = "Setting a timer for $minutes minutes, Sir."
                parsedSuccess = true
            }
        } else {
            // Find numbers
            val numbers = command.filter { it.isDigit() || it == ':' }
            if (numbers.isNotEmpty()) {
                try {
                    val parts = numbers.split(":")
                    var hour = 0
                    var minute = 0
                    if (parts.size >= 2) {
                        hour = parts[0].toInt()
                        minute = parts[1].toInt()
                    } else {
                        hour = numbers.toInt()
                    }

                    // PM offset adjustment
                    if (command.contains("pm") && hour < 12) {
                        hour += 12
                    } else if (command.contains("am") && hour == 12) {
                        hour = 0
                    }

                    alarmIntent.putExtra(AlarmClock.EXTRA_HOUR, hour)
                    alarmIntent.putExtra(AlarmClock.EXTRA_MINUTES, minute)
                    alarmIntent.putExtra(AlarmClock.EXTRA_MESSAGE, "Jarvis Assistant Alarm")
                    alarmIntent.putExtra(AlarmClock.EXTRA_SKIP_UI, false)
                    
                    val formattedMinute = String.format(Locale.getDefault(), "%02d", minute)
                    replyText = "Alarm scheduled for $hour:$formattedMinute, Sir."
                    parsedSuccess = true
                } catch (e: Exception) {
                    Log.e("Jarvis", "Alarm parse error: ${e.message}")
                }
            }
        }

        addMessage(replyText, isUser = false)
        speak(replyText)

        try {
            context.startActivity(alarmIntent)
        } catch (e: Exception) {
            addMessage("Alarm module interface error, Sir.", isUser = false)
            Log.e("Jarvis", "Alarm error: ${e.message}")
        }
    }

    private fun handleDialCommand(number: String) {
        val dialIntent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$number")).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        val reply = "Opening telephone array with terminal $number, Sir."
        addMessage(reply, isUser = false)
        speak(reply)
        try {
            context.startActivity(dialIntent)
        } catch (e: Exception) {
            Log.e("Jarvis", "Dial error: ${e.message}")
        }
    }

    private fun handleWebSearchCommand(query: String) {
        val searchIntent = Intent(Intent.ACTION_WEB_SEARCH).apply {
            putExtra(android.app.SearchManager.QUERY, query)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        val reply = "Querying digital archive grid for $query, Sir."
        addMessage(reply, isUser = false)
        speak(reply)
        try {
            context.startActivity(searchIntent)
        } catch (e: Exception) {
            Log.e("Jarvis", "Search error: ${e.message}")
        }
    }

    private fun handleFlashlightCommand(command: String) {
        val cameraManager = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
        try {
            val cameraId = cameraManager.cameraIdList[0]
            val toggleOn = command.contains("on") || !command.contains("off")
            cameraManager.setTorchMode(cameraId, toggleOn)
            
            val reply = if (toggleOn) "Flashlight initialized, Sir." else "Flashlight offline, Sir."
            addMessage(reply, isUser = false)
            speak(reply)
        } catch (e: Exception) {
            val replyFail = "Flashlight telemetry offline, Sir."
            addMessage(replyFail, isUser = false)
            speak(replyFail)
            Log.e("Jarvis", "Torch error: ${e.message}")
        }
    }

    private fun handleSettingsPanelCommand(command: String) {
        val intent = when {
            command.contains("wifi") -> {
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
                    Intent(Settings.Panel.ACTION_WIFI)
                } else {
                    Intent(Settings.ACTION_WIFI_SETTINGS)
                }
            }
            command.contains("bluetooth") -> {
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
                    Intent(Settings.Panel.ACTION_INTERNET_CONNECTIVITY)
                } else {
                    Intent(Settings.ACTION_BLUETOOTH_SETTINGS)
                }
            }
            else -> Intent(Settings.ACTION_DISPLAY_SETTINGS)
        }.apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }

        val reply = "Bypassing protocols, opening system configuration matrix, Sir."
        addMessage(reply, isUser = false)
        speak(reply)
        try {
            context.startActivity(intent)
        } catch (e: Exception) {
            Log.e("Jarvis", "Settings error: ${e.message}")
        }
    }

    // --- UTILITIES ---

    private fun addMessage(text: String, isUser: Boolean) {
        chatMessages.add(ChatMessage(text, isUser))
    }

    private fun loadInstalledApps() {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val pm = context.packageManager
                val intent = Intent(Intent.ACTION_MAIN, null).apply {
                    addCategory(Intent.CATEGORY_LAUNCHER)
                }
                
                // Get all activities with launcher category
                val launchables = pm.queryIntentActivities(intent, 0)
                val apps = launchables.mapNotNull { resolveInfo ->
                    val name = resolveInfo.loadLabel(pm).toString()
                    val packageName = resolveInfo.activityInfo.packageName
                    if (packageName != context.packageName) {
                        InstalledApp(name, packageName)
                    } else null
                }.distinctBy { it.packageName }.sortedBy { it.name }.take(12) // Limit to top 12 apps to avoid overloading bottom panel

                withContext(Dispatchers.Main) {
                    installedApps.clear()
                    installedApps.addAll(apps)
                }
            } catch (e: Exception) {
                Log.e("Jarvis", "Failed to load apps: ${e.message}")
            }
        }
    }

    private fun triggerToast(name: String, packageName: String) {
        toastAppName = name
        toastAppPackage = packageName
        showToast = true
        viewModelScope.launch {
            delay(3000)
            showToast = false
        }
    }

    override fun onCleared() {
        super.onCleared()
        speechRecognizer?.destroy()
        tts?.shutdown()
    }
}
