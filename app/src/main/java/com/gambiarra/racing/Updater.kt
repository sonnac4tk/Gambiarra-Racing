package com.gambiarra.racing

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.Toast
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * Procura versão nova no GitHub (version.json na branch main). Se houver,
 * pergunta, baixa o APK e abre a tela de instalação do Android.
 */
object Updater {
    private const val VERSION_URL =
        "https://raw.githubusercontent.com/sonnac4tk/Gambiarra-Racing/main/version.json"

    private var pendingApk: File? = null

    fun check(activity: Activity) {
        thread {
            try {
                val json = JSONObject(httpGetText("$VERSION_URL?t=${System.currentTimeMillis()}"))
                val code = json.getInt("versionCode")
                if (code <= BuildConfig.VERSION_CODE) return@thread
                val name = json.optString("versionName", code.toString())
                val apkUrl = json.getString("apkUrl")
                val notes = json.optString("notes", "")
                activity.runOnUiThread {
                    if (activity.isFinishing) return@runOnUiThread
                    AlertDialog.Builder(activity)
                        .setTitle("Nova versão disponível")
                        .setMessage("Versão $name\n\n$notes")
                        .setPositiveButton("Atualizar") { _, _ -> download(activity, apkUrl) }
                        .setNegativeButton("Depois", null)
                        .show()
                }
            } catch (_: Exception) {
                // sem internet ou sem atualização: segue o jogo
            }
        }
    }

    private fun download(activity: Activity, apkUrl: String) {
        val progress = AlertDialog.Builder(activity)
            .setTitle("Baixando atualização…")
            .setMessage("Aguarde um instante.")
            .setCancelable(false)
            .show()
        thread {
            try {
                val dir = File(activity.cacheDir, "updates").apply { mkdirs() }
                val file = File(dir, "gambiarra-racing.apk")
                val conn = open(apkUrl)
                conn.inputStream.use { input -> file.outputStream().use { input.copyTo(it) } }
                conn.disconnect()
                activity.runOnUiThread {
                    progress.dismiss()
                    pendingApk = file
                    install(activity)
                }
            } catch (e: Exception) {
                activity.runOnUiThread {
                    progress.dismiss()
                    Toast.makeText(activity, "Não deu pra baixar: ${e.message}", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    /** Chamado também ao voltar da tela de permissão. */
    fun install(activity: Activity) {
        val file = pendingApk ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.packageManager.canRequestPackageInstalls()) {
            Toast.makeText(activity, "Permita instalar apps desta fonte e volte para o jogo.", Toast.LENGTH_LONG).show()
            activity.startActivity(
                Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${activity.packageName}"))
            )
            return
        }
        pendingApk = null
        val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", file)
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        activity.startActivity(intent)
    }

    private fun open(url: String): HttpURLConnection {
        val conn = URL(url).openConnection() as HttpURLConnection
        conn.connectTimeout = 15000
        conn.readTimeout = 60000
        conn.instanceFollowRedirects = true
        conn.setRequestProperty("Cache-Control", "no-cache")
        return conn
    }

    private fun httpGetText(url: String): String {
        val conn = open(url)
        try {
            if (conn.responseCode != 200) throw IllegalStateException("HTTP ${conn.responseCode}")
            return conn.inputStream.bufferedReader().use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }
}
