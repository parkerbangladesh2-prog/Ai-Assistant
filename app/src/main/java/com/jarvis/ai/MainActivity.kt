package com.jarvis.ai

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import android.widget.ImageView
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.*
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MicOff
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.viewmodel.compose.viewModel

class MainActivity : ComponentActivity() {

    private val requestPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { isGranted ->
        if (isGranted) {
            // Permission granted, handled in view model/UI
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val viewModel: JarvisViewModel = viewModel()
            JarvisTheme {
                MainScreen(
                    viewModel = viewModel,
                    onRequestPermission = {
                        requestPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                    }
                )
            }
        }
    }
}

@Composable
fun JarvisTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = darkColorScheme(
            background = Color(0xFF060A10),
            surface = Color(0xFF0B131C)
        ),
        content = content
    )
}

@Composable
fun MainScreen(
    viewModel: JarvisViewModel,
    onRequestPermission: () -> Unit
) {
    val context = LocalContext.current
    val hasAudioPermission = ContextCompat.checkSelfPermission(
        context, Manifest.permission.RECORD_AUDIO
    ) == PackageManager.PERMISSION_GRANTED

    var showPermissionDialog by remember { mutableStateOf(!hasAudioPermission) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF060A10))
            .drawBehind {
                // Drawing dynamic tech grid-line background pattern
                val gridSpacing = 40.dp.toPx()
                val paintColor = Color(0x4FD8FF).copy(alpha = 0.04f)
                
                // Vertical lines
                var x = 0f
                while (x < size.width) {
                    drawLine(
                        color = paintColor,
                        start = Offset(x, 0f),
                        end = Offset(x, size.height),
                        strokeWidth = 1f
                    )
                    x += gridSpacing
                }
                
                // Horizontal lines
                var y = 0f
                while (y < size.height) {
                    drawLine(
                        color = paintColor,
                        start = Offset(0f, y),
                        end = Offset(size.width, y),
                        strokeWidth = 1f
                    )
                    y += gridSpacing
                }
            }
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // HEADER BAR
            HeaderPanel(viewModel.jarvisState)

            Spacer(modifier = Modifier.height(24.dp))

            // THE CENTRAL ANIMATED ORB
            JarvisOrb(
                state = viewModel.jarvisState,
                statusText = viewModel.systemStatus
            )

            Spacer(modifier = Modifier.height(16.dp))

            // VOICE MIC BUTTON & SPEECH TEXT FEEDBACK
            MicControlSection(
                viewModel = viewModel,
                hasPermission = hasAudioPermission,
                onPromptPermission = onRequestPermission
            )

            Spacer(modifier = Modifier.height(16.dp))

            // SCROLLABLE TRANSCRIPT PANEL
            TranscriptPanel(
                messages = viewModel.chatMessages,
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(16.dp))

            // BOTTOM PANEL: SCANNED APPLICATIONS MATRIX
            BottomAppMatrix(
                apps = viewModel.installedApps,
                onAppClick = { app ->
                    viewModel.processCommand("open ${app.name}")
                }
            )
        }

        // SLIDING DOWN TOAST NOTIFICATION FOR APP LAUNCH
        AnimatedVisibility(
            visible = viewModel.showToast,
            enter = slideInVertically(initialOffsetY = { -it }),
            exit = slideOutVertically(targetOffsetY = { -it }),
            modifier = Modifier
                .align(Alignment.TopCenter)
                .padding(top = 24.dp, start = 16.dp, end = 16.dp)
        ) {
            AppLaunchToast(
                appName = viewModel.toastAppName,
                packageName = viewModel.toastAppPackage
            )
        }

        // PERMISSION RATIONALE DIALOG OVERLAY
        if (showPermissionDialog && !hasAudioPermission) {
            PermissionRationaleDialog(
                onConfirm = {
                    showPermissionDialog = false
                    onRequestPermission()
                },
                onDismiss = {
                    showPermissionDialog = false
                }
            )
        }
    }
}

@Composable
fun HeaderPanel(state: JarvisState) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, Color(0x4FD8FF).copy(alpha = 0.15f), RoundedCornerShape(4.dp))
            .background(Color(0xFF0B131C).copy(alpha = 0.7f))
            .padding(vertical = 10.dp, horizontal = 14.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column {
            Text(
                text = "J.A.R.V.I.S.",
                color = Color(0xFF4FD8FF),
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.SansSerif,
                letterSpacing = 2.sp
            )
            Text(
                text = "INTELLIGENT HOME HUD // STARK-CORE",
                color = Color(0xFF4FD8FF).copy(alpha = 0.5f),
                fontSize = 9.sp,
                fontFamily = FontFamily.Monospace,
                letterSpacing = 1.sp
            )
        }
        
        Row(verticalAlignment = Alignment.CenterVertically) {
            // Pulse indicator
            val infiniteTransition = rememberInfiniteTransition(label = "pulse")
            val alpha by infiniteTransition.animateFloat(
                initialValue = 0.3f,
                targetValue = 1.0f,
                animationSpec = infiniteRepeatable(
                    animation = tween(1200, easing = LinearEasing),
                    repeatMode = RepeatMode.Reverse
                ),
                label = "indicator"
            )

            val color = when (state) {
                JarvisState.IDLE -> Color(0xFF4FD8FF)
                JarvisState.LISTENING -> Color(0xFF4FD8FF)
                JarvisState.THINKING -> Color(0xFF4FD8FF)
                JarvisState.SPEAKING -> Color(0xFFFFB454)
            }

            Box(
                modifier = Modifier
                    .size(8.dp)
                    .clip(CircleShape)
                    .background(color.copy(alpha = alpha))
            )
            Spacer(modifier = Modifier.width(6.dp))
            Text(
                text = state.name,
                color = color,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace
            )
        }
    }
}

@Composable
fun JarvisOrb(
    state: JarvisState,
    statusText: String
) {
    val infiniteTransition = rememberInfiniteTransition(label = "orbRotation")

    // Rotation angle transitions based on state speeds
    val ring1Speed = when (state) {
        JarvisState.LISTENING -> 1500
        JarvisState.THINKING -> 800
        else -> 4000
    }
    val ring2Speed = when (state) {
        JarvisState.LISTENING -> 1000
        JarvisState.THINKING -> 600
        else -> 3000
    }
    val ring3Speed = when (state) {
        JarvisState.LISTENING -> 800
        JarvisState.THINKING -> 400
        else -> 2000
    }

    val angle1 by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = -360f,
        animationSpec = infiniteRepeatable(
            animation = tween(ring1Speed, easing = LinearEasing)
        ),
        label = "r1"
    )

    val angle2 by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(ring2Speed, easing = LinearEasing)
        ),
        label = "r2"
    )

    val angle3 by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = -360f,
        animationSpec = infiniteRepeatable(
            animation = tween(ring3Speed, easing = LinearEasing)
        ),
        label = "r3"
    )

    // Breathing / pulsing animation
    val pulseScale by infiniteTransition.animateFloat(
        initialValue = 0.92f,
        targetValue = 1.08f,
        animationSpec = infiniteRepeatable(
            animation = tween(if (state == JarvisState.THINKING) 600 else 1800, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "pulse"
    )

    val color = if (state == JarvisState.SPEAKING) Color(0xFFFFB454) else Color(0xFF4FD8FF)

    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.padding(vertical = 12.dp)
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier.size(190.dp)
        ) {
            // Glow backdrop
            Box(
                modifier = Modifier
                    .size(100.dp)
                    .drawBehind {
                        drawCircle(
                            brush = Brush.radialGradient(
                                colors = listOf(color.copy(alpha = 0.25f), Color.Transparent),
                                center = center,
                                radius = size.minDimension / 1.1f * pulseScale
                            )
                        )
                    }
            )

            // Canvas drawing concentric tech rings
            Canvas(modifier = Modifier.fillMaxSize()) {
                // Ring 1 (Outer - Dash arc)
                rotate(angle1) {
                    drawArc(
                        color = color.copy(alpha = 0.2f),
                        startAngle = 0f,
                        sweepAngle = 100f,
                        useCenter = false,
                        topLeft = Offset(center.x - 75.dp.toPx(), center.y - 75.dp.toPx()),
                        size = androidx.compose.ui.geometry.Size(150.dp.toPx(), 150.dp.toPx()),
                        style = Stroke(width = 3.dp.toPx())
                    )
                    drawArc(
                        color = color.copy(alpha = 0.4f),
                        startAngle = 180f,
                        sweepAngle = 110f,
                        useCenter = false,
                        topLeft = Offset(center.x - 75.dp.toPx(), center.y - 75.dp.toPx()),
                        size = androidx.compose.ui.geometry.Size(150.dp.toPx(), 150.dp.toPx()),
                        style = Stroke(width = 3.dp.toPx())
                    )
                }

                // Ring 2 (Middle - Segmented arc)
                rotate(angle2) {
                    drawArc(
                        color = color.copy(alpha = 0.5f),
                        startAngle = 45f,
                        sweepAngle = 70f,
                        useCenter = false,
                        topLeft = Offset(center.x - 55.dp.toPx(), center.y - 55.dp.toPx()),
                        size = androidx.compose.ui.geometry.Size(110.dp.toPx(), 110.dp.toPx()),
                        style = Stroke(width = 2.dp.toPx())
                    )
                    drawArc(
                        color = color.copy(alpha = 0.7f),
                        startAngle = 225f,
                        sweepAngle = 80f,
                        useCenter = false,
                        topLeft = Offset(center.x - 55.dp.toPx(), center.y - 55.dp.toPx()),
                        size = androidx.compose.ui.geometry.Size(110.dp.toPx(), 110.dp.toPx()),
                        style = Stroke(width = 2.dp.toPx())
                    )
                }

                // Ring 3 (Inner - Precise fast dash)
                rotate(angle3) {
                    drawArc(
                        color = color.copy(alpha = 0.8f),
                        startAngle = 90f,
                        sweepAngle = 60f,
                        useCenter = false,
                        topLeft = Offset(center.x - 38.dp.toPx(), center.y - 38.dp.toPx()),
                        size = androidx.compose.ui.geometry.Size(76.dp.toPx(), 76.dp.toPx()),
                        style = Stroke(width = 1.5.dp.toPx())
                    )
                    drawArc(
                        color = color.copy(alpha = 0.5f),
                        startAngle = 270f,
                        sweepAngle = 60f,
                        useCenter = false,
                        topLeft = Offset(center.x - 38.dp.toPx(), center.y - 38.dp.toPx()),
                        size = androidx.compose.ui.geometry.Size(76.dp.toPx(), 76.dp.toPx()),
                        style = Stroke(width = 1.5.dp.toPx())
                    )
                }

                // Glowing Solid Core with pulsing scale
                drawCircle(
                    color = color.copy(alpha = 0.15f),
                    radius = 24.dp.toPx() * pulseScale
                )
                drawCircle(
                    color = color,
                    radius = 16.dp.toPx() * (if (state == JarvisState.THINKING) pulseScale else 1f)
                )
                drawCircle(
                    color = Color.White,
                    radius = 7.dp.toPx()
                )
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        // Center status label
        Text(
            text = statusText,
            color = color,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = FontFamily.Monospace,
            letterSpacing = 2.sp
        )
    }
}

@Composable
fun MicControlSection(
    viewModel: JarvisViewModel,
    hasPermission: Boolean,
    onPromptPermission: () -> Unit
) {
    val isListening = viewModel.jarvisState == JarvisState.LISTENING

    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.fillMaxWidth()
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .size(64.dp)
                .clip(CircleShape)
                .background(
                    if (isListening) Color(0xFF4FD8FF).copy(alpha = 0.15f)
                    else Color(0xFF0B131C)
                )
                .border(
                    width = 1.5.dp,
                    color = if (isListening) Color(0xFF4FD8FF) else Color(0x4FD8FF).copy(alpha = 0.3f),
                    shape = CircleShape
                )
                .clickable {
                    if (!hasPermission) {
                        onPromptPermission()
                    } else {
                        if (isListening) {
                            viewModel.stopListening()
                        } else {
                            viewModel.startListening()
                        }
                    }
                }
        ) {
            Icon(
                imageVector = if (isListening) Icons.Default.MicOff else Icons.Default.Mic,
                contentDescription = "Voice Input",
                tint = if (isListening) Color(0xFF4FD8FF) else Color(0xFF6C8A99),
                modifier = Modifier.size(28.dp)
            )
        }

        if (viewModel.currentSpeechText.isNotEmpty()) {
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = "\"${viewModel.currentSpeechText}\"",
                color = Color(0xFFFFB454),
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
                fontFamily = FontFamily.SansSerif,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(horizontal = 24.dp)
            )
        }
    }
}

@Composable
fun TranscriptPanel(
    messages: List<ChatMessage>,
    modifier: Modifier = Modifier
) {
    val listState = rememberLazyListState()

    // Autoscroll to bottom whenever a new message is appended
    LaunchedEffect(messages.size) {
        if (messages.isNotEmpty()) {
            listState.animateScrollToItem(messages.size - 1)
        }
    }

    Box(
        modifier = modifier
            .border(1.dp, Color(0x4FD8FF).copy(alpha = 0.1f), RoundedCornerShape(4.dp))
            .background(Color(0xFF0B131C).copy(alpha = 0.5f))
            .padding(10.dp)
    ) {
        LazyColumn(
            state = listState,
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            items(messages) { message ->
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = if (message.isUser) Alignment.End else Alignment.Start
                ) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(4.dp))
                            .background(
                                if (message.isUser) Color(0xFFFFB454).copy(alpha = 0.08f)
                                else Color(0xFF4FD8FF).copy(alpha = 0.06f)
                            )
                            .border(
                                width = 1.dp,
                                color = if (message.isUser) Color(0xFFFFB454).copy(alpha = 0.3f)
                                else Color(0xFF4FD8FF).copy(alpha = 0.2f),
                                shape = RoundedCornerShape(4.dp)
                            )
                            .padding(horizontal = 12.dp, vertical = 8.dp)
                            .widthIn(max = 280.dp)
                    ) {
                        Text(
                            text = message.text,
                            color = if (message.isUser) Color(0xFFFFB454) else Color(0xFF4FD8FF),
                            fontSize = 13.sp,
                            fontFamily = FontFamily.SansSerif,
                            lineHeight = 18.sp
                        )
                    }
                    
                    Spacer(modifier = Modifier.height(2.dp))
                    
                    Text(
                        text = "${if (message.isUser) "OPERATOR" else "JARVIS"} // ${message.timestamp}",
                        color = (if (message.isUser) Color(0xFFFFB454) else Color(0xFF4FD8FF)).copy(alpha = 0.4f),
                        fontSize = 8.sp,
                        fontFamily = FontFamily.Monospace,
                        letterSpacing = 0.5.sp,
                        modifier = Modifier.padding(horizontal = 4.dp)
                    )
                }
            }
        }
    }
}

@Composable
fun BottomAppMatrix(
    apps: List<InstalledApp>,
    onAppClick: (InstalledApp) -> Unit
) {
    val context = LocalContext.current
    val pm = context.packageManager

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, Color(0x4FD8FF).copy(alpha = 0.1f), RoundedCornerShape(4.dp))
            .background(Color(0xFF0B131C).copy(alpha = 0.4f))
            .padding(10.dp)
    ) {
        Text(
            text = "SCAN_SYSTEM_APPLICATIONS // LINKED SHORTCUTS",
            color = Color(0xFF4FD8FF).copy(alpha = 0.6f),
            fontSize = 9.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = FontFamily.Monospace,
            letterSpacing = 1.sp,
            modifier = Modifier.padding(bottom = 8.dp)
        )

        if (apps.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(64.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "NO LOCAL APPLICATIONS SYNCED",
                    color = Color(0xFF4FD8FF).copy(alpha = 0.3f),
                    fontSize = 11.sp,
                    fontFamily = FontFamily.Monospace
                )
            }
        } else {
            // Display standard 4-column matrix grid
            val rowCount = (apps.size + 3) / 4
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                for (r in 0 until rowCount) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        for (c in 0..3) {
                            val index = r * 4 + c
                            if (index < apps.size) {
                                val app = apps[index]
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .border(1.dp, Color(0x4FD8FF).copy(alpha = 0.08f), RoundedCornerShape(4.dp))
                                        .background(Color(0xFF060A10).copy(alpha = 0.6f))
                                        .clickable { onAppClick(app) }
                                        .padding(6.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Column(
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        verticalArrangement = Arrangement.Center
                                    ) {
                                        // Dynamic package manager icon drawable loaded securely in AndroidView
                                        Box(
                                            modifier = Modifier
                                                .size(24.dp)
                                                .clip(RoundedCornerShape(4.dp)),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            AndroidView(
                                                factory = { ctx ->
                                                    ImageView(ctx).apply {
                                                        scaleType = ImageView.ScaleType.FIT_CENTER
                                                    }
                                                },
                                                update = { imageView ->
                                                    try {
                                                        val icon = pm.getApplicationIcon(app.packageName)
                                                        imageView.setImageDrawable(icon)
                                                    } catch (e: Exception) {
                                                        imageView.setImageResource(android.R.drawable.sym_def_app_icon)
                                                    }
                                                },
                                                modifier = Modifier.fillMaxSize()
                                            )
                                        }
                                        
                                        Spacer(modifier = Modifier.height(4.dp))
                                        
                                        Text(
                                            text = app.name.uppercase(Locale.getDefault()),
                                            color = Color(0xFF4FD8FF).copy(alpha = 0.8f),
                                            fontSize = 8.sp,
                                            fontWeight = FontWeight.Medium,
                                            fontFamily = FontFamily.SansSerif,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            textAlign = TextAlign.Center
                                        )
                                    }
                                }
                            } else {
                                Box(modifier = Modifier.weight(1f)) // Empty spacer spacer
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AppLaunchToast(
    appName: String,
    packageName: String
) {
    val context = LocalContext.current
    val pm = context.packageManager

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.5.dp, Color(0xFFFFB454), RoundedCornerShape(6.dp))
            .background(Color(0xFF0B131C))
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(36.dp)
                .clip(RoundedCornerShape(6.dp))
        ) {
            AndroidView(
                factory = { ctx ->
                    ImageView(ctx).apply {
                        scaleType = ImageView.ScaleType.FIT_CENTER
                    }
                },
                update = { imageView ->
                    try {
                        val icon = pm.getApplicationIcon(packageName)
                        imageView.setImageDrawable(icon)
                    } catch (e: Exception) {
                        imageView.setImageResource(android.R.drawable.sym_def_app_icon)
                    }
                },
                modifier = Modifier.fillMaxSize()
            )
        }

        Spacer(modifier = Modifier.width(12.dp))

        Column {
            Text(
                text = "LAUNCHING PROCESS...",
                color = Color(0xFFFFB454),
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
                letterSpacing = 1.sp
            )
            Text(
                text = appName.uppercase(Locale.getDefault()),
                color = Color.White,
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.SansSerif
            )
        }
    }
}

@Composable
fun PermissionRationaleDialog(
    onConfirm: () -> Unit,
    onDismiss: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = Icons.Default.Warning,
                    contentDescription = "Security Alert",
                    tint = Color(0xFFFFB454),
                    modifier = Modifier.size(24.dp)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = "HARDWARE_SYNC_RATIONALE",
                    fontFamily = FontFamily.Monospace,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color(0xFFFFB454)
                )
            }
        },
        text = {
            Text(
                text = "Operator, JARVIS requires access to the microphone array (RECORD_AUDIO) to process speech subroutines and translate voice telemetry into actions. Please approve the link bypass.",
                fontSize = 12.sp,
                color = Color(0xFF6C8A99)
            )
        },
        confirmButton = {
            TextButton(
                onClick = onConfirm,
                colors = ButtonDefaults.textButtonColors(contentColor = Color(0xFF4FD8FF))
            ) {
                Text("AUTHORIZE LINK", fontFamily = FontFamily.Monospace, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(
                onClick = onDismiss,
                colors = ButtonDefaults.textButtonColors(contentColor = Color(0xFF6C8A99))
            ) {
                Text("ABORT", fontFamily = FontFamily.Monospace, fontSize = 11.sp)
            }
        },
        containerColor = Color(0xFF0B131C),
        shape = RoundedCornerShape(4.dp),
        modifier = Modifier.border(1.dp, Color(0xFFFFB454).copy(alpha = 0.3f), RoundedCornerShape(4.dp))
    )
}
