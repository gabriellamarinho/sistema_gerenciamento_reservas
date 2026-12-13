{{/* Rótulos comuns */}}
{{- define "hotel.labels" -}}
app.kubernetes.io/part-of: hotel
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version }}
{{- end -}}

{{/*
Seletor de um componente. Uso: include "hotel.selector" "front"
*/}}
{{- define "hotel.selector" -}}
app.kubernetes.io/part-of: hotel
app.kubernetes.io/component: {{ . }}
{{- end -}}

{{/*
Garante 1 réplica por nó: anti-afinidade OBRIGATÓRIA pelo hostname.
Com 3 réplicas e 3 nós, o scheduler não tem outra opção a não ser colocar
exatamente uma em cada nó (uma 4ª réplica ficaria Pending).
Uso: include "hotel.umPorNo" "front"
*/}}
{{- define "hotel.umPorNo" -}}
affinity:
  podAntiAffinity:
    requiredDuringSchedulingIgnoredDuringExecution:
      - topologyKey: kubernetes.io/hostname
        labelSelector:
          matchLabels:
            {{- include "hotel.selector" . | nindent 12 }}
{{- end -}}

{{/*
Rolling update compatível com 1 réplica por nó: sem Pod extra (maxSurge 0),
senão o Pod novo nunca seria agendado.
*/}}
{{- define "hotel.estrategia" -}}
strategy:
  type: RollingUpdate
  rollingUpdate:
    maxSurge: 0
    maxUnavailable: 1
{{- end -}}

{{- define "hotel.imagem" -}}
{{ .root.Values.imagens.registry }}/{{ .nome }}:{{ .root.Values.imagens.tag }}
{{- end -}}
